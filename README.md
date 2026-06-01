# Nachet Store

Boutique en ligne (HTML, CSS, JavaScript, PHP, MySQL).

## Installation

1. Copier `config/database.example.php` vers `config/database.php` et configurer MySQL.
2. Démarrer Apache et MySQL (XAMPP).
3. Ouvrir dans le navigateur : `http://localhost/web%20e-com/database/setup.php`
4. Accéder au site : `http://localhost/web%20e-com/`

## Compte administrateur

Les **admins ne s'inscrivent pas** (pas de Sign Up). Le compte est créé par `database/setup.php` :

- Email : `admin@nachetstore.tn`
- Mot de passe : `password`

Utilisez **Login** → redirection vers `admin.html`. Le lien **Admin** apparaît dans le menu uniquement pour un admin connecté.

Les **clients** utilisent **Sign Up** pour créer un compte (`role = customer`).
## Auteur

Projet créé par Mohamed Aziz Nachet.
