<?php
// API pour la gestion des produits
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

try {
    switch($method) {
        case 'GET':
            if (isset($_GET['id'])) {
                // Récupérer un seul produit par son ID
                $id = filter_var($_GET['id'], FILTER_SANITIZE_NUMBER_INT);
                $stmt = $db->prepare("SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ? AND p.status = 'active'");
                $stmt->execute([$id]);
                $product = $stmt->fetch();
                
                if ($product) {
                    echo json_encode(['success' => true, 'data' => $product]);
                } else {
                    http_response_code(404);
                    echo json_encode(['success' => false, 'message' => 'Produit non trouvé']);
                }
            } else {
                // Récupérer les produits avec filtres optionnels
                $category = isset($_GET['category']) ? htmlspecialchars(strip_tags($_GET['category']), ENT_QUOTES, 'UTF-8') : null;
                $brand = isset($_GET['brand']) ? htmlspecialchars(strip_tags($_GET['brand']), ENT_QUOTES, 'UTF-8') : null;
                
                $sql = "SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.status = 'active'";
                $params = [];
                
                if ($category) {
                    $sql .= " AND c.name = ?";
                    $params[] = $category;
                }
                
                if ($brand) {
                    $sql .= " AND p.brand = ?";
                    $params[] = $brand;
                }
                
                $sql .= " ORDER BY p.created_at DESC";
                
                $stmt = $db->prepare($sql);
                $stmt->execute($params);
                $products = $stmt->fetchAll();
                
                echo json_encode(['success' => true, 'data' => $products]);
            }
            break;
            
        case 'POST':
            // Ajout d'un produit (réservé admin)
            $data = json_decode(file_get_contents('php://input'), true);
            
            if ($data === null || !is_array($data) || empty($data['name']) || empty($data['price']) || empty($data['image']) || empty($data['category_id'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Nom, prix, catégorie et image requis']);
                exit;
            }

            $catStmt = $db->prepare("SELECT id FROM categories WHERE id = ?");
            $catStmt->execute([(int) $data['category_id']]);
            if (!$catStmt->fetch()) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Catégorie invalide']);
                exit;
            }
            
            $stmt = $db->prepare("INSERT INTO products (name, slug, price, image, category_id, brand, stock, description, short_description, screen, ram, storage, camera, battery, processor, operating_system, color, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            
            $result = $stmt->execute([
                $data['name'],
                $data['slug'] ?? strtolower(str_replace(' ', '-', $data['name'])),
                (float)$data['price'],
                $data['image'],
                isset($data['category_id']) ? (int)$data['category_id'] : null,
                $data['brand'] ?? null,
                isset($data['stock']) ? (int)$data['stock'] : 0,
                $data['description'] ?? '',
                $data['short_description'] ?? '',
                $data['screen'] ?? '',
                $data['ram'] ?? '',
                $data['storage'] ?? '',
                $data['camera'] ?? '',
                $data['battery'] ?? '',
                $data['processor'] ?? '',
                $data['operating_system'] ?? '',
                $data['color'] ?? '',
                $data['status'] ?? 'active'
            ]);
            
            if ($result) {
                $productId = $db->lastInsertId();
                echo json_encode(['success' => true, 'message' => 'Produit créé', 'id' => $productId]);
            } else {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Erreur lors de la création']);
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
?>
