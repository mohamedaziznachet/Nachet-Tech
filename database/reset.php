<?php
// Script pour réinitialiser complètement la base de données
// ATTENTION : supprime toutes les données existantes !

$scriptDir = dirname(__FILE__);
$configFile = $scriptDir . '/../config/database.php';

if (!file_exists($configFile)) {
    die("✗ Fichier de config introuvable\n");
}

require_once $configFile;

echo "Réinitialisation de la base de données...\n";

try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";charset=" . DB_CHARSET,
        DB_USER,
        DB_PASS,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
} catch(PDOException $e) {
    die("✗ Connexion MySQL échouée : " . $e->getMessage() . "\n");
}

// Drop database si elle existe
try {
    $pdo->exec("DROP DATABASE IF EXISTS " . DB_NAME);
    echo "✓ Ancienne base supprimée\n";
} catch(PDOException $e) {
    echo "⚠ Impossible de supprimer la base : " . $e->getMessage() . "\n";
}

// Créer nouvelle base
try {
    $pdo->exec("CREATE DATABASE " . DB_NAME . " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE " . DB_NAME);
    echo "✓ Nouvelle base créée\n";
} catch(PDOException $e) {
    die("✗ Erreur lors de la création de la base : " . $e->getMessage() . "\n");
}

$sqlFile = __DIR__ . '/tech_store.sql';
if (!file_exists($sqlFile)) {
    die("✗ SQL introuvable : $sqlFile\n");
}

$sql = file_get_contents($sqlFile);
$sql = preg_replace('/--.*$/m', '', $sql);
$sql = preg_replace('/\/\*.*?\*\//s', '', $sql);

$statements = array_filter(
    array_map('trim', explode(';', $sql)),
    function($stmt) {
        return !empty($stmt) && strlen($stmt) > 10;
    }
);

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
        echo "⚠ " . $e->getMessage() . "\n";
    }
}

try {
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
} catch(PDOException $e) {}

echo "✓ Réimportation terminée ($successCount requêtes exécutées)\n";

// Création de l'admin par défaut
try {
    $hashedPassword = password_hash('password', PASSWORD_DEFAULT);
    $pdo->exec("INSERT INTO users (firstname, lastname, email, password, role, status, email_verified) 
                VALUES ('Admin', 'Nachet Store', 'admin@nachetstore.tn', '$hashedPassword', 'admin', 'active', 1)");
    echo "✓ Admin par défaut créé : admin@nachetstore.tn / password\n";
} catch(PDOException $e) {
    echo "✗ Erreur admin : " . $e->getMessage() . "\n";
}

echo "Reset complet !\n";
?>
