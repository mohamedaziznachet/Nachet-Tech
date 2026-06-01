<?php
// API pour la création et la gestion des commandes
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT');
header('Access-Control-Allow-Headers: Content-Type');

session_start();
require_once 'security.php';
require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

try {
    switch($method) {
        case 'POST':
            $data = $GLOBALS['sanitized_input'] ?? json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['items']) || !is_array($data['items'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Les articles de la commande sont requis']);
                exit;
            }
            
            $userId = $_SESSION['user_id'] ?? null;
            
            // Calcul du total
            $subtotal = 0;
            foreach ($data['items'] as $item) {
                if (isset($item['price']) && isset($item['quantity'])) {
                    $subtotal += (float)$item['price'] * (int)$item['quantity'];
                }
            }
            $shippingCost = $data['shipping_cost'] ?? 0;
            $total = $subtotal + $shippingCost;
            
            $orderNumber = 'ORD-' . date('Ymd') . '-' . strtoupper(uniqid());
            
            $db->beginTransaction();
            
            try {
                $stmt = $db->prepare("
                    INSERT INTO orders (
                        order_number, user_id, total, subtotal, shipping_cost,
                        shipping_firstname, shipping_lastname, shipping_email, shipping_phone,
                        shipping_address, shipping_city, shipping_postal_code, shipping_country,
                        payment_method, payment_status, customer_notes
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ");
                
                $stmt->execute([
                    $orderNumber,
                    $userId,
                    $total,
                    $subtotal,
                    $shippingCost,
                    $data['shipping']['firstname'] ?? '',
                    $data['shipping']['lastname'] ?? '',
                    $data['shipping']['email'] ?? '',
                    $data['shipping']['phone'] ?? '',
                    $data['shipping']['address'] ?? '',
                    $data['shipping']['city'] ?? '',
                    $data['shipping']['postal_code'] ?? '',
                    $data['shipping']['country'] ?? 'Tunisia',
                    $data['payment_method'] ?? 'cash_on_delivery',
                    'pending',
                    $data['customer_notes'] ?? ''
                ]);
                
                $orderId = $db->lastInsertId();
                
                $itemStmt = $db->prepare("
                    INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price, subtotal)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                ");
                
                foreach ($data['items'] as $item) {
                    if (!isset($item['product_id']) || !isset($item['name']) || !isset($item['price']) || !isset($item['quantity'])) {
                        throw new Exception('Données de l\'article invalides');
                    }
                    
                    // Vérifier si actif
                    $prodCheck = $db->prepare("SELECT status, name FROM products WHERE id = ?");
                    $prodCheck->execute([(int)$item['product_id']]);
                    $prodInfo = $prodCheck->fetch();
                    if (!$prodInfo || $prodInfo['status'] !== 'active') {
                        throw new Exception('Le produit "' . ($prodInfo['name'] ?? $item['name']) . '" n\'est plus disponible.');
                    }
                    
                    $itemSubtotal = (float)$item['price'] * (int)$item['quantity'];
                    $itemStmt->execute([
                        $orderId,
                        (int)$item['product_id'],
                        $item['name'],
                        $item['image'] ?? '',
                        (int)$item['quantity'],
                        (float)$item['price'],
                        $itemSubtotal
                    ]);
                    
                    // MàJ Stock
                    $updateStock = $db->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
                    $updateStock->execute([(int)$item['quantity'], (int)$item['product_id']]);
                }
                
                // Vider le panier BDD
                if ($userId) {
                    $clearCart = $db->prepare("DELETE FROM cart_items WHERE user_id = ?");
                    $clearCart->execute([$userId]);
                }
                
                $paymentStatus = 'pending';
                $paymentReference = null;
                
                if ($data['payment_method'] === 'credit_card' && !empty($data['payment_details'])) {
                    $cardNumber = str_replace(' ', '', $data['payment_details']['card_number']);
                    if (validateCardNumber($cardNumber)) {
                        $paymentStatus = 'paid';
                        $paymentReference = 'CC-' . substr($cardNumber, -4) . '-' . time();
                        
                        $updatePayment = $db->prepare("UPDATE orders SET payment_status = ?, payment_reference = ? WHERE id = ?");
                        $updatePayment->execute([$paymentStatus, $paymentReference, $orderId]);
                    }
                } else if ($data['payment_method'] === 'bank_transfer') {
                    $paymentReference = 'BT-' . $orderId . '-' . time();
                    $updatePayment = $db->prepare("UPDATE orders SET payment_reference = ? WHERE id = ?");
                    $updatePayment->execute([$paymentReference, $orderId]);
                } else if ($data['payment_method'] === 'paypal') {
                    $paymentStatus = 'pending';
                    $paymentReference = 'PP-' . $orderId . '-' . time();
                    $updatePayment = $db->prepare("UPDATE orders SET payment_status = ?, payment_reference = ? WHERE id = ?");
                    $updatePayment->execute([$paymentStatus, $paymentReference, $orderId]);
                } else {
                    $paymentReference = 'COD-' . $orderId . '-' . time();
                    $updatePayment = $db->prepare("UPDATE orders SET payment_reference = ? WHERE id = ?");
                    $updatePayment->execute([$paymentReference, $orderId]);
                }
                
                $db->commit();
                
                echo json_encode([
                    'success' => true,
                    'message' => 'Commande créée avec succès !',
                    'order_id' => $orderId,
                    'order_number' => $orderNumber,
                    'payment_status' => $paymentStatus,
                    'payment_reference' => $paymentReference
                ]);
                
            } catch(Exception $e) {
                $db->rollBack();
                throw $e;
            }
            break;
            
        case 'GET':
            if (!isset($_SESSION['user_id'])) {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Non authentifié']);
                exit;
            }
            
            $orderId = $_GET['id'] ?? null;
            
            if ($orderId) {
                // Détails d'une commande
                $stmt = $db->prepare("
                    SELECT o.*, 
                           u.firstname, u.lastname, u.email as user_email
                    FROM orders o
                    LEFT JOIN users u ON o.user_id = u.id
                    WHERE o.id = ? AND o.user_id = ?
                ");
                $stmt->execute([$orderId, $_SESSION['user_id']]);
                $order = $stmt->fetch();
 
                if (!$order) {
                    http_response_code(404);
                    echo json_encode(['success' => false, 'message' => 'Commande introuvable']);
                    exit;
                }
 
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
            } else {
                // Liste de toutes les commandes du client
                $stmt = $db->prepare("
                    SELECT o.*, 
                           COUNT(oi.id) as item_count,
                           SUM(oi.quantity) as total_quantity
                    FROM orders o
                    LEFT JOIN order_items oi ON o.id = oi.order_id
                    WHERE o.user_id = ?
                    GROUP BY o.id
                    ORDER BY o.created_at DESC
                ");
                $stmt->execute([$_SESSION['user_id']]);
                $orders = $stmt->fetchAll();
                
                echo json_encode(['success' => true, 'data' => $orders]);
            }
            break;
            
        default:
            http_response_code(405);
            echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    }
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Erreur SQL : ' . $e->getMessage()]);
} catch(Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}

// Algorithme de Luhn pour valider la carte bancaire
function validateCardNumber($cardNumber) {
    $cardNumber = preg_replace('/\D/', '', $cardNumber);
    
    if (strlen($cardNumber) < 13 || strlen($cardNumber) > 19) {
        return false;
    }
 
    $sum = 0;
    $numDigits = strlen($cardNumber);
    $parity = $numDigits % 2;
 
    for ($i = 0; $i < $numDigits; $i++) {
        $digit = intval($cardNumber[$i]);
        if ($i % 2 == $parity) {
            $digit *= 2;
        }
        if ($digit > 9) {
            $digit -= 9;
        }
        $sum += $digit;
    }
 
    return ($sum % 10) == 0;
}
?>
