<?php
// API pour la gestion et simulation de paiement des commandes
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

session_start();
require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

try {
    $action = $_GET['action'] ?? '';

    switch($action) {
        case 'process':
            if ($method !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
                exit;
            }

            $data = json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['order_id']) || empty($data['payment_method'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID commande et mode de paiement requis']);
                exit;
            }

            $orderId = $data['order_id'];
            $paymentMethod = $data['payment_method'];
            $paymentDetails = $data['payment_details'] ?? null;

            // Commande existante ?
            $stmt = $db->prepare("SELECT id, total, payment_status FROM orders WHERE id = ?");
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();

            if (!$order) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Commande introuvable']);
                exit;
            }

            if ($order['payment_status'] === 'paid') {
                echo json_encode(['success' => true, 'message' => 'Commande déjà payée', 'status' => 'paid']);
                exit;
            }

            $paymentStatus = 'pending';
            $paymentReference = null;

            switch($paymentMethod) {
                case 'cash_on_delivery':
                    $paymentStatus = 'pending';
                    $paymentReference = 'COD-' . $orderId . '-' . time();
                    break;

                case 'credit_card':
                    if (empty($paymentDetails)) {
                        http_response_code(400);
                        echo json_encode(['success' => false, 'message' => 'Coordonnées bancaires requises']);
                        exit;
                    }

                    $cardNumber = str_replace(' ', '', $paymentDetails['card_number']);
                    if (!validateCardNumber($cardNumber)) {
                        http_response_code(400);
                        echo json_encode(['success' => false, 'message' => 'Numéro de carte invalide']);
                        exit;
                    }

                    // Simulation de validation paiement par carte
                    $paymentStatus = 'paid';
                    $paymentReference = 'CC-' . substr($cardNumber, -4) . '-' . time();
                    break;

                case 'bank_transfer':
                    $paymentStatus = 'pending';
                    $paymentReference = 'BT-' . $orderId . '-' . time();
                    break;

                case 'paypal':
                    $paymentStatus = 'pending';
                    $paymentReference = 'PP-' . $orderId . '-' . time();
                    break;

                default:
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Mode de paiement invalide']);
                    exit;
            }

            $updateStmt = $db->prepare("
                UPDATE orders 
                SET payment_status = ?, payment_reference = ?, updated_at = NOW() 
                WHERE id = ?
            ");
            $updateStmt->execute([$paymentStatus, $paymentReference, $orderId]);

            echo json_encode([
                'success' => true,
                'message' => 'Paiement traité avec succès',
                'payment_status' => $paymentStatus,
                'payment_reference' => $paymentReference
            ]);
            break;

        case 'verify':
            if ($method !== 'GET') {
                http_response_code(405);
                echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
                exit;
            }

            $orderId = $_GET['order_id'] ?? null;
            
            if (!$orderId) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID commande requis']);
                exit;
            }

            $stmt = $db->prepare("SELECT payment_status, payment_reference FROM orders WHERE id = ?");
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();

            if (!$order) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Commande introuvable']);
                exit;
            }

            echo json_encode([
                'success' => true,
                'payment_status' => $order['payment_status'],
                'payment_reference' => $order['payment_reference']
            ]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Action invalide']);
    }
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Erreur SQL : ' . $e->getMessage()]);
} catch(Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}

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
