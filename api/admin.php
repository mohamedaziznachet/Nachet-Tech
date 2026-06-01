<?php
/**
 * Admin API Endpoint
 * Handles admin operations (requires admin authentication)
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

session_start();
require_once 'security.php';
require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// Check if user is authenticated and is admin
if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not authenticated']);
    exit;
}

// Check if user is admin
$sessionRole = strtolower($_SESSION['user_role'] ?? '');
$allowedAdminRoles = ['admin', 'super_admin', 'moderator', 'manager'];
if (!in_array($sessionRole, $allowedAdminRoles, true)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Access denied. Admin only.']);
    exit;
}

try {
    switch($action) {
        case 'products':
            // Get all products (both active and inactive) for admin management
            $stmt = $db->query("SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.created_at DESC");
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);
            echo json_encode(['success' => true, 'data' => $products]);
            break;

        case 'categories':
            $stmt = $db->query("SELECT id, name, description FROM categories ORDER BY name ASC");
            $categories = $stmt->fetchAll(PDO::FETCH_ASSOC);
            echo json_encode(['success' => true, 'data' => $categories]);
            break;

        case 'users':
            // Get all users
            $stmt = $db->query("SELECT id, firstname, lastname, email, phone, city, status, created_at FROM users ORDER BY created_at DESC");
            $users = $stmt->fetchAll();
            echo json_encode(['success' => true, 'data' => $users]);
            break;

        case 'orders':
            // Get all orders
            $stmt = $db->query("
                SELECT o.*, 
                       u.firstname, u.lastname, u.email as user_email,
                       COUNT(oi.id) as item_count,
                       SUM(oi.quantity) as total_quantity
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                LEFT JOIN order_items oi ON o.id = oi.order_id
                GROUP BY o.id
                ORDER BY o.created_at DESC
            ");
            $orders = $stmt->fetchAll();
            echo json_encode(['success' => true, 'data' => $orders]);
            break;

        case 'order_details':
            // Get order details with items
            $orderId = $_GET['id'] ?? null;
            if (!$orderId) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Order ID is required']);
                exit;
            }

            // Get order
            $stmt = $db->prepare("
                SELECT o.*, 
                       u.firstname, u.lastname, u.email as user_email
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                WHERE o.id = ?
            ");
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();

            if (!$order) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Order not found']);
                exit;
            }

            // Get order items
            $itemsStmt = $db->prepare("
                SELECT oi.*, p.image as product_image
                FROM order_items oi
                LEFT JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = ?
            ");
            $itemsStmt->execute([$orderId]);
            $items = $itemsStmt->fetchAll();

            $order['items'] = $items;
            echo json_encode(['success' => true, 'data' => $order]);
            break;

        case 'delete_product':
            // Delete product (Soft-delete / Deactivate)
            if ($method !== 'DELETE') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }

            $productId = $_GET['id'] ?? null;
            if (!$productId) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Product ID is required']);
                exit;
            }

            // Always soft-delete by setting status to inactive
            $stmt = $db->prepare("UPDATE products SET status = 'inactive' WHERE id = ?");
            $stmt->execute([$productId]);
            echo json_encode(['success' => true, 'message' => 'Product deactivated (made invisible)']);
            break;

        case 'update_product':
            // Update product
            if ($method !== 'PUT') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }

            $data = getSanitizedJsonInput();
            
            if ($data === null || !is_array($data) || empty($data['id'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Product ID is required']);
                exit;
            }

            $productId = (int)$data['id'];

            // Check if product exists
            $checkStmt = $db->prepare("SELECT id FROM products WHERE id = ?");
            $checkStmt->execute([$productId]);
            if (!$checkStmt->fetch()) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Product not found']);
                exit;
            }

            // Build update query dynamically based on provided fields
            $updateFields = [];
            $updateValues = [];

            $allowedFields = [
                'name', 'slug', 'price', 'image', 'category_id', 'brand', 
                'stock', 'description', 'short_description', 'status',
                'screen', 'ram', 'storage', 'camera', 'battery', 
                'processor', 'operating_system', 'color'
            ];

            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = ?";
                    if ($field === 'price') {
                        $updateValues[] = (float)$data[$field];
                    } elseif ($field === 'category_id' || $field === 'stock') {
                        $updateValues[] = (int)$data[$field];
                    } else {
                        $updateValues[] = $data[$field];
                    }
                }
            }

            if (empty($updateFields)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'No fields to update']);
                exit;
            }

            $updateValues[] = $productId;
            $sql = "UPDATE products SET " . implode(', ', $updateFields) . ", updated_at = NOW() WHERE id = ?";
            
            $stmt = $db->prepare($sql);
            $result = $stmt->execute($updateValues);

            if ($result) {
                echo json_encode(['success' => true, 'message' => 'Product updated successfully']);
            } else {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Failed to update product']);
            }
            break;

        case 'update_order':
            // Update order status
            if ($method !== 'PUT') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Method not allowed']);
                exit;
            }

            $data = json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['order_id']) || empty($data['status'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Order ID and status are required']);
                exit;
            }

            $validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
            if (!in_array($data['status'], $validStatuses)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid status']);
                exit;
            }

            $stmt = $db->prepare("UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?");
            $stmt->execute([$data['status'], $data['order_id']]);
            
            // Update timestamps based on status
            if ($data['status'] === 'shipped') {
                $checkStmt = $db->prepare("SELECT shipped_at FROM orders WHERE id = ?");
                $checkStmt->execute([$data['order_id']]);
                if (!$checkStmt->fetchColumn()) {
                    $updateStmt = $db->prepare("UPDATE orders SET shipped_at = NOW() WHERE id = ?");
                    $updateStmt->execute([$data['order_id']]);
                }
            }

            if ($data['status'] === 'delivered') {
                $checkStmt = $db->prepare("SELECT delivered_at FROM orders WHERE id = ?");
                $checkStmt->execute([$data['order_id']]);
                if (!$checkStmt->fetchColumn()) {
                    $updateStmt = $db->prepare("UPDATE orders SET delivered_at = NOW() WHERE id = ?");
                    $updateStmt->execute([$data['order_id']]);
                }
            }

            echo json_encode(['success' => true, 'message' => 'Order status updated']);
            break;

        case 'stats':
            // Get admin statistics
            $stats = [];

            // Total products
            $stmt = $db->query("SELECT COUNT(*) as count FROM products WHERE status = 'active'");
            $result = $stmt->fetch();
            $stats['products'] = (int)($result['count'] ?? 0);

            // Total orders
            $stmt = $db->query("SELECT COUNT(*) as count FROM orders");
            $result = $stmt->fetch();
            $stats['orders'] = (int)($result['count'] ?? 0);

            // Total users
            $stmt = $db->query("SELECT COUNT(*) as count FROM users WHERE role = 'customer'");
            $result = $stmt->fetch();
            $stats['users'] = (int)($result['count'] ?? 0);

            // Total revenue (sum of delivered orders)
            $stmt = $db->query("SELECT SUM(total) as revenue FROM orders WHERE status = 'delivered'");
            $result = $stmt->fetch();
            $stats['revenue'] = (float)($result['revenue'] ?? 0);

            echo json_encode(['success' => true, 'data' => $stats, 'products' => $stats['products'], 'orders' => $stats['orders'], 'users' => $stats['users'], 'revenue' => $stats['revenue']]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
} catch(Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>

