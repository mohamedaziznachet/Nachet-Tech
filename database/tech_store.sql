CREATE DATABASE IF NOT EXISTS tech_store_r CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Select the database
USE tech_store_r;

-- Set default storage engine to InnoDB (required for foreign keys)
SET default_storage_engine = InnoDB;

-- Drop existing tables if they exist (in reverse order of dependencies)
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS product_reviews;
DROP TABLE IF EXISTS wishlist;
DROP TABLE IF EXISTS admin_activity_log;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS users;

-- ============================================
-- Categories Table (No dependencies)
-- ============================================
CREATE TABLE categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    image VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Users Table (No dependencies)
-- ============================================
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    postal_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'Tunisia',
    role ENUM('customer', 'admin') DEFAULT 'customer',
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    email_verified BOOLEAN DEFAULT FALSE,
    newsletter BOOLEAN DEFAULT FALSE,
    avatar VARCHAR(500),
    date_of_birth DATE,
    gender ENUM('male', 'female', 'other'),
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Admins Table (No dependencies)
-- ============================================
CREATE TABLE admins (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'admin', 'moderator', 'manager') DEFAULT 'admin',
    permissions TEXT,
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
    last_login TIMESTAMP NULL,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    failed_login_attempts INT DEFAULT 0,
    locked_until TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add self-referencing foreign key for admins (after table creation)
ALTER TABLE admins 
ADD CONSTRAINT fk_admin_created_by 
FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL;

-- ============================================
-- Products Table (Depends on categories)
-- ============================================
CREATE TABLE products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    price DECIMAL(10, 2) NOT NULL,
    discount_price DECIMAL(10, 2) DEFAULT NULL,
    image VARCHAR(500) NOT NULL,
    category_id INT,
    brand VARCHAR(100),
    stock INT DEFAULT 0,
    min_stock INT DEFAULT 5,
    description TEXT,
    short_description VARCHAR(500),
    status ENUM('active', 'inactive', 'out_of_stock') DEFAULT 'active',
    screen VARCHAR(100),
    screen_size VARCHAR(50),
    screen_resolution VARCHAR(100),
    ram VARCHAR(50),
    storage VARCHAR(50),
    camera VARCHAR(200),
    front_camera VARCHAR(100),
    battery VARCHAR(50),
    battery_capacity INT,
    processor VARCHAR(100),
    operating_system VARCHAR(100),
    weight VARCHAR(50),
    dimensions VARCHAR(100),
    color VARCHAR(100),
    meta_title VARCHAR(255),
    meta_description TEXT,
    tags VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category_id),
    INDEX idx_brand (brand),
    INDEX idx_status (status),
    INDEX idx_price (price),
    INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key for products (after table creation)
ALTER TABLE products 
ADD CONSTRAINT fk_product_category 
FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;

-- ============================================
-- Cart Items Table (Depends on users and products)
-- ============================================
CREATE TABLE cart_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_product (product_id),
    UNIQUE KEY unique_user_product (user_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign keys for cart_items
ALTER TABLE cart_items 
ADD CONSTRAINT fk_cart_user 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE cart_items 
ADD CONSTRAINT fk_cart_product 
FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;

-- ============================================
-- Orders Table (Depends on users)
-- ============================================
CREATE TABLE orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT,
    total DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    shipping_cost DECIMAL(10, 2) DEFAULT 0.00,
    discount DECIMAL(10, 2) DEFAULT 0.00,
    tax DECIMAL(10, 2) DEFAULT 0.00,
    shipping_firstname VARCHAR(100),
    shipping_lastname VARCHAR(100),
    shipping_email VARCHAR(255),
    shipping_phone VARCHAR(20),
    shipping_address TEXT,
    shipping_city VARCHAR(100),
    shipping_postal_code VARCHAR(20),
    shipping_country VARCHAR(100),
    billing_firstname VARCHAR(100),
    billing_lastname VARCHAR(100),
    billing_email VARCHAR(255),
    billing_phone VARCHAR(20),
    billing_address TEXT,
    billing_city VARCHAR(100),
    billing_postal_code VARCHAR(20),
    billing_country VARCHAR(100),
    payment_method ENUM('cash_on_delivery', 'credit_card', 'bank_transfer', 'paypal') DEFAULT 'cash_on_delivery',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    payment_reference VARCHAR(255),
    status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned') DEFAULT 'pending',
    tracking_number VARCHAR(100),
    shipping_company VARCHAR(100),
    customer_notes TEXT,
    admin_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    shipped_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    INDEX idx_user (user_id),
    INDEX idx_order_number (order_number),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key for orders
ALTER TABLE orders 
ADD CONSTRAINT fk_order_user 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

-- ============================================
-- Order Items Table (Depends on orders and products)
-- ============================================
CREATE TABLE order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    product_id INT,
    product_name VARCHAR(255) NOT NULL,
    product_image VARCHAR(500),
    quantity INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    INDEX idx_order (order_id),
    INDEX idx_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign keys for order_items (THIS IS THE FIX)
ALTER TABLE order_items 
ADD CONSTRAINT fk_order_item_order 
FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;

ALTER TABLE order_items 
ADD CONSTRAINT fk_order_item_product 
FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;

-- ============================================
-- Product Reviews Table (Depends on products, users, orders)
-- ============================================
CREATE TABLE product_reviews (
    id INT PRIMARY KEY AUTO_INCREMENT,
    product_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(255),
    comment TEXT,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    helpful_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_product (product_id),
    INDEX idx_user (user_id),
    INDEX idx_status (status),
    UNIQUE KEY unique_user_product_review (user_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign keys for product_reviews
ALTER TABLE product_reviews 
ADD CONSTRAINT fk_review_product 
FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;

ALTER TABLE product_reviews 
ADD CONSTRAINT fk_review_user 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE product_reviews 
ADD CONSTRAINT fk_review_order 
FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;

-- ============================================
-- Wishlist Table (Depends on users and products)
-- ============================================
CREATE TABLE wishlist (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_product (product_id),
    UNIQUE KEY unique_user_product_wishlist (user_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign keys for wishlist
ALTER TABLE wishlist 
ADD CONSTRAINT fk_wishlist_user 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE wishlist 
ADD CONSTRAINT fk_wishlist_product 
FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;

-- ============================================
-- Admin Activity Log Table (Depends on admins)
-- ============================================
CREATE TABLE admin_activity_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admin_id INT NOT NULL,
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id INT,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_admin (admin_id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key for admin_activity_log
ALTER TABLE admin_activity_log 
ADD CONSTRAINT fk_log_admin 
FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE;

-- ============================================
-- Insert Sample Data
-- ============================================

-- Insert Categories
INSERT INTO categories (name, description) VALUES
('Smartphone', 'Téléphones intelligents de toutes marques'),
('Tablette', 'Tablettes et appareils mobiles'),
('Accessoires', 'Accessoires pour smartphones et tablettes');

-- Insert Products
INSERT INTO products (
    name, slug, price, image, category_id, brand, stock, description, short_description,
    screen, screen_size, ram, storage, camera, front_camera, battery, battery_capacity, processor, operating_system, color, status
) VALUES
('Realme Note 14', 'realme-note-14', 839.00, './img/not14.jpg', 1, 'Realme', 15, 
 'Smartphone performant avec écran FHD+ et batterie longue durée', 
 'Écran 6.72" FHD+ 90Hz, 8GB RAM, 128GB stockage', 
 '6.72" FHD+ 90Hz', '6.72"', '8 GB', '128 GB', '50 MP + 2 MP', '8 MP', '5000 mAh', 5000, 
 'Snapdragon 685', 'Android 14', 'Noir, Bleu', 'active'),

('iPhone 16 Pro', 'iphone-16-pro', 3099.00, './img/iphone16pro.jpg', 1, 'Apple', 8,
 'iPhone 16 Pro avec puce A18 Pro et système de caméra avancé',
 'Écran 6.3" Super Retina XDR, 8GB RAM, 128GB stockage',
 '6.3" Super Retina XDR', '6.3"', '8 GB', '128 GB', '48 MP + 12 MP + 12 MP', '12 MP',
 '3350 mAh', 3350, 'A18 Pro', 'iOS 18', 'Titanium Nature, Titanium Bleu', 'active'),

('iPhone 16 Pro Max', 'iphone-16-pro-max', 3799.00, './img/iphone16promax.jpg', 1, 'Apple', 5,
 'iPhone 16 Pro Max avec écran plus grand et batterie améliorée',
 'Écran 6.9" Super Retina XDR, 8GB RAM, 256GB stockage',
 '6.9" Super Retina XDR', '6.9"', '8 GB', '256 GB', '48 MP + 12 MP + 12 MP', '12 MP',
 '4676 mAh', 4676, 'A18 Pro', 'iOS 18', 'Titanium Nature, Titanium Bleu', 'active'),

('iPhone 16', 'iphone-16', 2299.00, './img/iphone16.jpg', 1, 'Apple', 12,
 'iPhone 16 avec puce A18 et caméra double',
 'Écran 6.1" Super Retina XDR, 6GB RAM, 128GB stockage',
 '6.1" Super Retina XDR', '6.1"', '6 GB', '128 GB', '48 MP + 12 MP', '12 MP',
 '3561 mAh', 3561, 'A18', 'iOS 18', 'Noir, Bleu, Rose, Vert', 'active'),

('Samsung Galaxy S25 Ultra', 'samsung-galaxy-s25-ultra', 4379.00, './img/sultra25.jpg', 1, 'Samsung', 6,
 'Samsung Galaxy S25 Ultra avec caméra 200 MP et écran premium',
 'Écran 6.8" Dynamic AMOLED 2X, 12GB RAM, 256GB stockage',
 '6.8" Dynamic AMOLED 2X', '6.8"', '12 GB', '256 GB', '200 MP + 50 MP + 12 MP', '12 MP',
 '5000 mAh', 5000, 'Snapdragon 8 Gen 3', 'Android 15', 'Noir, Violet, Titanium', 'active'),

('Itel A50C', 'itel-a50c', 359.00, './img/Itel A50C.jpg', 1, 'Itel', 20,
 'Smartphone économique avec batterie longue durée',
 'Écran 6.6" HD+, 2GB RAM, 32GB stockage',
 '6.6" HD+', '6.6"', '2 GB', '32 GB', '8 MP + 0.3 MP', '5 MP',
 '5000 mAh', 5000, 'Unisoc SC9832E', 'Android 13 Go', 'Noir, Bleu', 'active'),

('Samsung Galaxy A07', 'samsung-galaxy-a07', 409.00, './img/Samsung Galaxy A07.jpg', 1, 'Samsung', 18,
 'Samsung Galaxy A07 avec caméra 50 MP',
 'Écran 6.7" PLS LCD, 4GB RAM, 64GB stockage',
 '6.7" PLS LCD', '6.7"', '4 GB', '64 GB', '50 MP + 2 MP', '5 MP',
 '5000 mAh', 5000, 'Unisoc T618', 'Android 14', 'Noir, Bleu, Vert', 'active'),

('Honor X5b', 'honor-x5b', 419.00, './img/Honor X5b.jpg', 1, 'Honor', 14,
 'Honor X5b avec batterie 5200 mAh',
 'Écran 6.56" TFT LCD, 4GB RAM, 128GB stockage',
 '6.56" TFT LCD', '6.56"', '4 GB', '128 GB', '50 MP + 2 MP', '5 MP',
 '5200 mAh', 5200, 'MediaTek Helio G85', 'Android 13', 'Noir, Bleu', 'active'),

('Xiaomi Redmi A5', 'xiaomi-redmi-a5', 375.00, './img/Xiaomi Redmi A5.jpg', 1, 'Xiaomi', 22,
 'Xiaomi Redmi A5 smartphone économique',
 'Écran 6.52" HD+, 3GB RAM, 64GB stockage',
 '6.52" HD+', '6.52"', '3 GB', '64 GB', '8 MP + 0.3 MP', '5 MP',
 '5000 mAh', 5000, 'MediaTek Helio G36', 'Android 13 Go', 'Noir, Bleu, Vert', 'active');

-- Insert Default Admin User (password: password)
-- Note: In production, change this password immediately!
INSERT INTO users (firstname, lastname, email, password, role, status, email_verified) VALUES
('Admin', 'Nachet Store', 'admin@nachetstore.tn', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 'active', TRUE);

-- Insert Sample Customer User (password: password)
INSERT INTO users (firstname, lastname, email, password, phone, city, role, status, email_verified) VALUES
('John', 'Doe', 'john.doe@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 
 '+21612345678', 'Tunis', 'customer', 'active', TRUE);

-- ============================================
-- Create Views for Common Queries
-- ============================================

CREATE VIEW vw_products_details AS
SELECT 
    p.*,
    c.name as category_name,
    c.description as category_description,
    CASE 
        WHEN p.stock = 0 THEN 'out_of_stock'
        WHEN p.stock <= p.min_stock THEN 'low_stock'
        ELSE 'in_stock'
    END as stock_status
FROM products p
LEFT JOIN categories c ON p.category_id = c.id;

CREATE VIEW vw_order_summary AS
SELECT 
    o.*,
    u.firstname,
    u.lastname,
    u.email as user_email,
    COUNT(oi.id) as item_count,
    SUM(oi.quantity) as total_quantity
FROM orders o
LEFT JOIN users u ON o.user_id = u.id
LEFT JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id;