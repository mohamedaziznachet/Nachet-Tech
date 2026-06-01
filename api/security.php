<?php
// security.php - Centralized security utilities for all API endpoints
// Mohamed Aziz Nachet

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

/**
 * Enforce a simple session‑based rate limit.
 * Allows up to $limit requests per $window seconds.
 */
function enforce_rate_limit(int $limit = 100, int $window = 60): void {
    if (!isset($_SESSION['api_requests'])) {
        $_SESSION['api_requests'] = [];
    }
    $now = time();
    // Discard timestamps older than the window.
    $_SESSION['api_requests'] = array_filter(
        $_SESSION['api_requests'],
        fn($ts) => ($now - $ts) < $window
    );
    if (count($_SESSION['api_requests']) >= $limit) {
        http_response_code(429);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Too Many Requests - Rate limit exceeded']);
        exit;
    }
    // Record current request.
    $_SESSION['api_requests'][] = $now;
}

/**
 * Recursively sanitises input data.
 * Strips HTML tags and encodes special characters using UTF‑8.
 */
function sanitize_input($data) {
    if (is_array($data)) {
        $sanitized = [];
        foreach ($data as $k => $v) {
            $sanitized[$k] = sanitize_input($v);
        }
        return $sanitized;
    }
    if (is_string($data)) {
        $clean = strip_tags($data);
        $clean = htmlspecialchars($clean, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        return $clean;
    }
    return $data;
}

// Apply rate limiting for every request.
enforce_rate_limit();

// Sanitize superglobals.
$_GET  = sanitize_input($_GET);
$_POST = sanitize_input($_POST);

// Sanitize JSON payload if present and expose it via global variable.
$raw = file_get_contents('php://input');
if ($raw !== false && $raw !== '') {
    $json = json_decode($raw, true);
    if (json_last_error() === JSON_ERROR_NONE) {
        $GLOBALS['sanitized_input'] = sanitize_input($json);
    }
}
?>
