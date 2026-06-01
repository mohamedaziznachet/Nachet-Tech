<?php
// Upload d'images produit (admin uniquement)
// Mohamed Aziz Nachet

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

session_start();

if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Non authentifié']);
    exit;
}

$sessionRole = strtolower($_SESSION['user_role'] ?? '');
$allowedAdminRoles = ['admin', 'super_admin', 'moderator', 'manager'];
if (!in_array($sessionRole, $allowedAdminRoles, true)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Accès refusé']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    exit;
}

if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Aucune image reçue']);
    exit;
}

$file = $_FILES['image'];
$maxSize = 5 * 1024 * 1024; // 5 Mo
if ($file['size'] > $maxSize) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Image trop volumineuse (max 5 Mo)']);
    exit;
}

$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mime = finfo_file($finfo, $file['tmp_name']);
finfo_close($finfo);

$allowed = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
];

if (!isset($allowed[$mime])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Format non autorisé (JPG, PNG, WEBP, GIF)']);
    exit;
}

$uploadDir = dirname(__DIR__) . '/img/uploads/';
if (!is_dir($uploadDir)) {
    if (!mkdir($uploadDir, 0755, true)) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Impossible de créer le dossier uploads']);
        exit;
    }
}

$filename = 'prod_' . bin2hex(random_bytes(8)) . '.' . $allowed[$mime];
$destination = $uploadDir . $filename;

if (!move_uploaded_file($file['tmp_name'], $destination)) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Échec de l\'enregistrement de l\'image']);
    exit;
}

$publicPath = './img/uploads/' . $filename;
echo json_encode([
    'success' => true,
    'path' => $publicPath,
    'message' => 'Image enregistrée'
]);
?>
