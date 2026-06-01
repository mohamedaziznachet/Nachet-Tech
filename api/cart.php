<?php
// API pour la gestion du panier en base pour les utilisateurs connectés
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

session_start();
require_once 'security.php';
require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];
$userId = $_SESSION['user_id'] ?? null;

try {
    switch($method) {
        case 'GET':
            if ($userId) {
                // Récupérer le panier depuis la BDD si connecté
                $stmt = $db->prepare("
                    SELECT ci.*, p.name, p.image, p.stock 
                    FROM cart_items ci 
                    JOIN products p ON ci.product_id = p.id 
                    WHERE ci.user_id = ?
                ");
                $stmt->execute([$userId]);
                $items = $stmt->fetchAll();
            } else {
                // Invité : géré en JS (localStorage)
                $items = [];
            }
            
            $totalItems = 0;
            $subtotal = 0;
            if (!empty($items) && is_array($items)) {
                foreach ($items as $item) {
                    if (isset($item['quantity'])) {
                        $totalItems += (int)$item['quantity'];
                    }
                    if (isset($item['price']) && isset($item['quantity'])) {
                        $subtotal += (float)$item['price'] * (int)$item['quantity'];
                    }
                }
            }
            
            echo json_encode([
                'success' => true,
                'data' => $items,
                'total_items' => $totalItems,
                'subtotal' => round($subtotal, 2)
            ]);
            break;
            
        case 'POST':
                        $data = $GLOBALS['sanitized_input'] ?? json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['product_id']) || empty($data['quantity'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID produit et quantité requis']);
                exit;
            }
            
            if (!$userId) {
                // Pour les invités, le localStorage JS fait le travail
                echo json_encode(['success' => true, 'message' => 'Ajouté au panier local']);
                exit;
            }
            
            // Prix et statut
            $stmt = $db->prepare("SELECT price, stock, status FROM products WHERE id = ?");
            $stmt->execute([$data['product_id']]);
            $product = $stmt->fetch();
            
            if (!$product || $product['status'] !== 'active') {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Ce produit n\'est plus disponible ou est inactif.']);
                exit;
            }
            
            // Déjà dans le panier ?
            $stmt = $db->prepare("SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?");
            $stmt->execute([$userId, $data['product_id']]);
            $existing = $stmt->fetch();
            
            if ($existing) {
                // Incrémente la quantité
                $newQuantity = $existing['quantity'] + $data['quantity'];
                $stmt = $db->prepare("UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE id = ?");
                $stmt->execute([$newQuantity, $existing['id']]);
            } else {
                // Ajout normal
                $stmt = $db->prepare("INSERT INTO cart_items (user_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
                $stmt->execute([$userId, $data['product_id'], $data['quantity'], $product['price']]);
            }
            
            echo json_encode(['success' => true, 'message' => 'Produit ajouté au panier']);
            break;
            
        case 'PUT':
            // Mise à jour quantité
                        $data = $GLOBALS['sanitized_input'] ?? json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['product_id']) || empty($data['quantity'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID produit et quantité requis']);
                exit;
            }
            
            if (!$userId) {
                echo json_encode(['success' => true, 'message' => 'Panier mis à jour localement']);
                exit;
            }
            
            $stmt = $db->prepare("UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE user_id = ? AND product_id = ?");
            $stmt->execute([$data['quantity'], $userId, $data['product_id']]);
            
            echo json_encode(['success' => true, 'message' => 'Panier mis à jour']);
            break;
            
        case 'DELETE':
            // Suppression du produit du panier
            $productId = $_GET['product_id'] ?? null;
            
            if (!$productId) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID produit requis']);
                exit;
            }
            
            if (!$userId) {
                echo json_encode(['success' => true, 'message' => 'Retiré du panier local']);
                exit;
            }
            
            $stmt = $db->prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?");
            $stmt->execute([$userId, $productId]);
            
            echo json_encode(['success' => true, 'message' => 'Produit retiré du panier']);
            break;
            
        default:
            http_response_code(405);
            echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    }
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Erreur de base de données : ' . $e->getMessage()]);
} catch(Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>
