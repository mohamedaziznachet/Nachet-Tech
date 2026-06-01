<?php
// API pour la gestion des utilisateurs (inscription, login, profil)
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT');
header('Access-Control-Allow-Headers: Content-Type');

session_start();
require_once '../config/database.php';

$db = Database::getInstance()->getConnection();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

try {
    switch($method) {
        case 'POST':
            if ($action === 'register') {
                // Inscription client
                $data = json_decode(file_get_contents('php://input'), true);
                
                if ($data === null || !is_array($data) || empty($data['email']) || empty($data['password']) || empty($data['firstname']) || empty($data['lastname'])) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Champs requis manquants']);
                    exit;
                }
                
                $email = trim($data['email']);

                // Les admins ne s'inscrivent pas
                try {
                    $stmt = $db->prepare("SELECT id FROM admins WHERE email = ?");
                    $stmt->execute([$email]);
                    if ($stmt->fetch()) {
                        http_response_code(400);
                        echo json_encode([
                            'success' => false,
                            'message' => 'Compte admin : connectez-vous directement.'
                        ]);
                        exit;
                    }
                } catch (PDOException $e) {
                    // Table admins absente
                }

                $stmt = $db->prepare("SELECT id, role FROM users WHERE email = ?");
                $stmt->execute([$email]);
                $existingUser = $stmt->fetch(PDO::FETCH_ASSOC);
                if ($existingUser) {
                    http_response_code(400);
                    if (($existingUser['role'] ?? '') === 'admin') {
                        echo json_encode([
                            'success' => false,
                            'message' => 'Compte admin : connectez-vous directement.'
                        ]);
                    } else {
                        echo json_encode(['success' => false, 'message' => 'Cet email est déjà utilisé']);
                    }
                    exit;
                }
                
                if (strlen($data['password']) < 8) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Le mot de passe doit faire au moins 8 caractères']);
                    exit;
                }
                
                $hashedPassword = password_hash($data['password'], PASSWORD_DEFAULT);
                
                // Uniquement rôle customer lors de l'inscription
                $stmt = $db->prepare("INSERT INTO users (firstname, lastname, email, password, phone, address, city, postal_code, newsletter, role, status, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'customer', 'active', 0)");
                $result = $stmt->execute([
                    $data['firstname'],
                    $data['lastname'],
                    $email,
                    $hashedPassword,
                    $data['phone'] ?? null,
                    $data['address'] ?? null,
                    $data['city'] ?? null,
                    $data['postal_code'] ?? null,
                    isset($data['newsletter']) ? 1 : 0
                ]);
                
                if ($result) {
                    $userId = $db->lastInsertId();
                    echo json_encode(['success' => true, 'message' => 'Compte créé avec succès !', 'user_id' => $userId]);
                } else {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Erreur lors de la création']);
                }
                
            } elseif ($action === 'login') {
                // Connexion
                $data = json_decode(file_get_contents('php://input'), true);
                
                if ($data === null || !is_array($data) || empty($data['email']) || empty($data['password'])) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Email et mot de passe requis']);
                    exit;
                }
                
                $email = trim($data['email']);
                $password = $data['password'];
                $loggedIn = false;
                $responseUser = null;

                // 1) Table users
                $stmt = $db->prepare("SELECT id, firstname, lastname, email, password, role, status FROM users WHERE email = ?");
                $stmt->execute([$email]);
                $user = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($user && password_verify($password, $user['password'])) {
                    if ($user['status'] !== 'active') {
                        http_response_code(403);
                        echo json_encode(['success' => false, 'message' => 'Compte inactif']);
                        exit;
                    }

                    $updateStmt = $db->prepare("UPDATE users SET last_login = NOW() WHERE id = ?");
                    $updateStmt->execute([$user['id']]);

                    $_SESSION['user_id'] = $user['id'];
                    $_SESSION['user_email'] = $user['email'];
                    $_SESSION['user_name'] = trim($user['firstname'] . ' ' . $user['lastname']);
                    $_SESSION['user_role'] = $user['role'];
                    unset($_SESSION['admin_table_login']);

                    $responseUser = [
                        'id' => (int) $user['id'],
                        'name' => $_SESSION['user_name'],
                        'email' => $user['email'],
                        'role' => $user['role']
                    ];
                    $loggedIn = true;
                }

                // 2) Table admins (si pas trouvé dans users)
                if (!$loggedIn) {
                    try {
                        $stmt = $db->prepare("SELECT id, firstname, lastname, email, password, role, status FROM admins WHERE email = ?");
                        $stmt->execute([$email]);
                        $admin = $stmt->fetch(PDO::FETCH_ASSOC);

                        if ($admin && password_verify($password, $admin['password'])) {
                            if ($admin['status'] !== 'active') {
                                http_response_code(403);
                                echo json_encode(['success' => false, 'message' => 'Compte admin inactif']);
                                exit;
                            }

                            $updateStmt = $db->prepare("UPDATE admins SET last_login = NOW() WHERE id = ?");
                            $updateStmt->execute([$admin['id']]);

                            $_SESSION['user_id'] = $admin['id'];
                            $_SESSION['user_email'] = $admin['email'];
                            $_SESSION['user_name'] = trim($admin['firstname'] . ' ' . $admin['lastname']);
                            $_SESSION['user_role'] = 'admin';
                            $_SESSION['admin_table_login'] = true;

                            $responseUser = [
                                'id' => (int) $admin['id'],
                                'name' => $_SESSION['user_name'],
                                'email' => $admin['email'],
                                'role' => 'admin'
                            ];
                            $loggedIn = true;
                        }
                    } catch (PDOException $e) {
                        // Ignorer si la table n'existe pas
                    }
                }

                if ($loggedIn && $responseUser) {
                    echo json_encode([
                        'success' => true,
                        'message' => 'Connexion réussie',
                        'user' => $responseUser
                    ]);
                } else {
                    http_response_code(401);
                    echo json_encode(['success' => false, 'message' => 'Email ou mot de passe incorrect']);
                }
                
            } elseif ($action === 'logout') {
                // Déconnexion
                session_destroy();
                echo json_encode(['success' => true, 'message' => 'Déconnecté avec succès']);
            }
            break;
            
        case 'GET':
            if ($action === 'profile') {
                // Profil de l'utilisateur connecté
                if (!isset($_SESSION['user_id'])) {
                    http_response_code(401);
                    echo json_encode(['success' => false, 'message' => 'Non authentifié']);
                    exit;
                }
                
                $stmt = $db->prepare("SELECT id, firstname, lastname, email, phone, address, city, postal_code, country, newsletter, created_at FROM users WHERE id = ?");
                $stmt->execute([$_SESSION['user_id']]);
                $user = $stmt->fetch();
                
                if ($user) {
                    echo json_encode(['success' => true, 'data' => $user]);
                } else {
                    http_response_code(404);
                    echo json_encode(['success' => false, 'message' => 'Profil introuvable']);
                }
            } elseif ($action === 'check') {
                // Vérifier si connecté
                if (isset($_SESSION['user_id'])) {
                    echo json_encode([
                        'success' => true,
                        'logged_in' => true,
                        'user' => [
                            'id' => $_SESSION['user_id'],
                            'name' => $_SESSION['user_name'] ?? '',
                            'email' => $_SESSION['user_email'] ?? '',
                            'role' => $_SESSION['user_role'] ?? 'customer'
                        ]
                    ]);
                } else {
                    echo json_encode(['success' => true, 'logged_in' => false]);
                }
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
