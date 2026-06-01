<?php
// Script pour installer la base de données
// A lancer au début du projet

require_once __DIR__ . '/../config/database.php';

try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";charset=" . DB_CHARSET,
        DB_USER,
        DB_PASS,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    
    // Création de la base de données
    $pdo->exec("CREATE DATABASE IF NOT EXISTS " . DB_NAME . " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE " . DB_NAME);
    
    echo "✓ Base de données '" . DB_NAME . "' OK\n";
    
} catch(PDOException $e) {
    die("✗ Erreur de connexion : " . $e->getMessage() . "\n");
}

$sqlFile = __DIR__ . '/tech_store.sql';
if (!file_exists($sqlFile)) {
    die("✗ Fichier SQL manquant : $sqlFile\n");
}

echo "✓ Fichier SQL trouvé\n";

$sql = file_get_contents($sqlFile);

// Nettoyage rapide des commentaires SQL
$sql = preg_replace('/--.*$/m', '', $sql);
$sql = preg_replace('/\/\*.*?\*\//s', '', $sql);

$statements = array_filter(
    array_map('trim', explode(';', $sql)),
    function($stmt) {
        return !empty($stmt) && strlen($stmt) > 10;
    }
);

// Désactiver les clés étrangères pendant l'install
try {
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
} catch(PDOException $e) {}

$successCount = 0;
foreach ($statements as $statement) {
    $statement = trim($statement);
    if (empty($statement)) continue;
    
    try {
        if (stripos($statement, 'CREATE DATABASE') !== false || stripos($statement, 'USE ') !== false) {
            continue;
        }
        $pdo->exec($statement);
        $successCount++;
    } catch(PDOException $e) {
        $errorMsg = $e->getMessage();
        if (stripos($errorMsg, 'already exists') !== false || stripos($errorMsg, 'Duplicate') !== false) {
            continue;
        }
        echo "⚠ Warning: " . $errorMsg . "\n";
    }
}

try {
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
} catch(PDOException $e) {}

echo "✓ Installation des tables terminée ($successCount requêtes exécutées)\n";

// Vérification rapide des tables
$tables = ['users', 'admins', 'products', 'categories', 'orders', 'order_items', 'cart_items'];
foreach ($tables as $table) {
    $stmt = $pdo->query("SHOW TABLES LIKE '$table'");
    if ($stmt->rowCount() > 0) {
        echo "  ✓ Table '$table' OK\n";
    } else {
        echo "  ✗ Table '$table' manquante !\n";
    }
}

// Admin par défaut
try {
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM users WHERE role = 'admin'");
    $adminCount = $stmt->fetch()['count'];
    
    if ($adminCount == 0) {
        echo "Création de l'admin par défaut...\n";
        $hashedPassword = password_hash('password', PASSWORD_DEFAULT);
        $pdo->exec("INSERT INTO users (firstname, lastname, email, password, role, status, email_verified) 
                    VALUES ('Admin', 'Nachet Store', 'admin@nachetstore.tn', '$hashedPassword', 'admin', 'active', 1)");
        echo "  ✓ Admin créé avec succès\n";
    }
} catch(PDOException $e) {
    echo "  ✗ Erreur création admin : " . $e->getMessage() . "\n";
}

echo "\nConfiguration terminée !\n";
echo "Admin par défaut : admin@nachetstore.tn / password\n";
?>
