// Gestionnaire de recherche de produits
// Mohamed Aziz Nachet

class SearchManager {
  constructor() {
    this.products = [];
    this.searchResults = [];
    this.init();
  }

  async init() {
    try {
      const response = await API.getProducts();
      this.products = response && response.data ? response.data : Array.isArray(response) ? response : [];
    } catch (error) {
      console.error('Erreur chargement recherche produits:', error);
    }
  }

  search(query) {
    if (!query || query.trim().length < 2) {
      return [];
    }

    const searchTerm = query.toLowerCase().trim();
    this.lastQuery = query;
    return this.products.filter(product => {
      if (product.status !== 'active') return false;
      
      const nameMatch = product.name.toLowerCase().includes(searchTerm);
      const brandMatch = product.brand && product.brand.toLowerCase().includes(searchTerm);
      const descMatch = (product.description || product.short_description || '').toLowerCase().includes(searchTerm);
      
      return nameMatch || brandMatch || descMatch;
    });
  }

  displayResults(results, container) {
    if (!container) return;

    if (results.length === 0) {
      container.innerHTML = '<div class="search-no-results">Aucun résultat trouvé</div>';
      return;
    }

    let html = '<div class="search-results-list">';
    results.slice(0, 5).forEach(product => {
      html += `
        <a href="product-detail.html?id=${product.id}" class="search-result-item">
          <img src="${product.image || './img/placeholder.jpg'}" alt="${product.name}" loading="lazy">
          <div class="search-result-info">
            <h4>${product.name}</h4>
            <p class="search-result-price">${product.price} TND</p>
          </div>
        </a>
      `;
    });
    html += '</div>';

    if (results.length > 5) {
      html += `<div class="search-more-results"><a href="index.html?search=${encodeURIComponent(this.lastQuery)}">Voir tous les résultats (${results.length})</a></div>`;
    }

    container.innerHTML = html;
  }
}

let searchManager;
document.addEventListener('DOMContentLoaded', function() {
  searchManager = new SearchManager();
});
