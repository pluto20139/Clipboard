/**
 * 苇渡智利车队管理系统 - 主应用逻辑
 * app.js
 */

// ==========================================
// 应用状态
// ==========================================
var AppState = {
  currentPage: 'dashboard',
  currentLang: 'zh'
};

// ==========================================
// 初始化应用
// ==========================================
function initApp() {
  renderLayout();
  setupEventListeners();
  navigateTo('dashboard');
}

// ==========================================
// 渲染整体布局
// ==========================================
function renderLayout() {
  var app = document.getElementById('app');
  
  var html = '';
  html += '<div class="app-container">';
  
  // Sidebar
  html += '<aside class="sidebar">';
  html += '  <div class="sidebar-logo">';
  html += '    <i class="fas fa-truck" style="font-size:24px;color:#1890ff;margin-right:10px;"></i>';
  html += '    <h1 id="appTitle">' + t('appNameShort') + '</h1>';
  html += '  </div>';
  html += '  <nav class="sidebar-menu" id="sidebarMenu">';
  html += '    <div class="menu-item active" data-page="dashboard"><i class="fas fa-chart-pie"></i><span class="menu-text">' + t('menu.dashboard') + '</span></div>';
  html += '    <div class="menu-item" data-page="vehicle"><i class="fas fa-truck"></i><span class="menu-text">' + t('menu.vehicle') + '</span></div>';
  html += '    <div class="menu-item" data-page="fence"><i class="fas fa-draw-polygon"></i><span class="menu-text">' + t('menu.fence') + '</span></div>';
  html += '    <div class="menu-item" data-page="riskAlert"><i class="fas fa-exclamation-triangle"></i><span class="menu-text">' + t('menu.riskAlert') + '</span></div>';
  html += '    <div class="menu-item" data-page="driving"><i class="fas fa-road"></i><span class="menu-text">' + t('menu.driving') + '</span></div>';
  html += '    <div class="menu-item" data-page="battery"><i class="fas fa-battery-three-quarters"></i><span class="menu-text">' + t('menu.battery') + '</span></div>';
  html += '  </nav>';
  html += '</aside>';
  
  // Main Area
  html += '<div class="main-area">';
  
  // Header
  html += '<header class="header">';
  html += '  <div class="header-left"><i class="fas fa-truck-moving"></i><span id="headerTitle">' + t('appName') + '</span></div>';
  html += '  <div class="header-right">';
  html += '    <span class="header-btn" style="cursor:default;opacity:0.8;"><i class="fas fa-building"></i><span>' + t('header.tenant') + '</span></span>';
  html += '    <div class="header-btn" onclick="alert(\'' + t('common.loading') + '\')"><i class="fas fa-key"></i><span>' + t('header.changePwd') + '</span></div>';
  html += '    <div class="header-btn" onclick="alert(\'' + t('common.loading') + '\')"><i class="fas fa-sign-out-alt"></i><span>' + t('header.logout') + '</span></div>';
  html += '    <div class="lang-dropdown">';
  html += '      <div class="header-btn" id="langSwitchBtn"><i class="fas fa-globe"></i><span id="langText">' + (getCurrentLang() === 'zh' ? '中文' : 'English') + '</span><i class="fas fa-chevron-down" style="font-size:10px;"></i></div>';
  html += '      <div class="lang-dropdown-menu" id="langDropdown">';
  html += '        <div class="lang-option ' + (getCurrentLang() === 'zh' ? 'active' : '') + '" data-lang="zh">中文</div>';
  html += '        <div class="lang-option ' + (getCurrentLang() === 'en' ? 'active' : '') + '" data-lang="en">English</div>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '</header>';
  
  // Content
  html += '<main class="content-page" id="contentArea"></main>';
  html += '</div>';
  html += '</div>';
  
  app.innerHTML = html;
}

// ==========================================
// 事件监听
// ==========================================
function setupEventListeners() {
  var sidebar = document.getElementById('sidebarMenu');
  if (sidebar) {
    sidebar.addEventListener('click', function(e) {
      var menuItem = e.target.closest('.menu-item');
      if (menuItem) {
        navigateTo(menuItem.dataset.page);
      }
    });
  }

  var langBtn = document.getElementById('langSwitchBtn');
  if (langBtn) {
    langBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      var dropdown = document.getElementById('langDropdown');
      if (dropdown) dropdown.classList.toggle('show');
    });
  }

  var langDropdown = document.getElementById('langDropdown');
  if (langDropdown) {
    langDropdown.addEventListener('click', function(e) {
      var option = e.target.closest('.lang-option');
      if (option) {
        var lang = option.dataset.lang;
        setLanguage(lang);
        AppState.currentLang = lang;
        var dd = document.getElementById('langDropdown');
        if (dd) dd.classList.remove('show');
        renderLayout();
        setupEventListeners();
        navigateTo(AppState.currentPage);
      }
    });
  }

  document.addEventListener('click', function() {
    var dd = document.getElementById('langDropdown');
    if (dd) dd.classList.remove('show');
  });

  window.addEventListener('languageChanged', function() {
    navigateTo(AppState.currentPage);
  });
}

// ==========================================
// 页面导航
// ==========================================
function navigateTo(page) {
  AppState.currentPage = page;
  
  var menuItems = document.querySelectorAll('.menu-item');
  for (var i = 0; i < menuItems.length; i++) {
    menuItems[i].classList.toggle('active', menuItems[i].dataset.page === page);
  }

  var contentArea = document.getElementById('contentArea');
  if (!contentArea) return;
  
  switch (page) {
    case 'dashboard': renderDashboard(contentArea); break;
    case 'vehicle': renderVehicleManager(contentArea); break;
    case 'fence': renderFenceManager(contentArea); break;
    case 'riskAlert': renderRiskAlert(contentArea); break;
    case 'driving': renderDrivingBehavior(contentArea); break;
    case 'battery': renderBatteryManager(contentArea); break;
    default:
      contentArea.innerHTML = '<div class="empty-state"><i class="fas fa-file"></i><p>Page not found</p></div>';
  }
}

// ==========================================
// 分页组件
// ==========================================
function renderPagination(container, pagination, onPageChange) {
  var page = pagination.page;
  var totalPages = pagination.totalPages;
  var total = pagination.total;
  
  var html = '<div class="pagination">';
  
  html += '<div class="page-item' + (page <= 1 ? ' disabled' : '') + '" data-page="' + (page - 1) + '">';
  html += '<i class="fas fa-chevron-left"></i></div>';
  
  var startPage = Math.max(1, page - 2);
  var endPage = Math.min(totalPages, page + 2);
  
  if (startPage > 1) {
    html += '<div class="page-item" data-page="1">1</div>';
    if (startPage > 2) html += '<div class="page-item disabled">...</div>';
  }
  
  for (var i = startPage; i <= endPage; i++) {
    html += '<div class="page-item' + (i === page ? ' active' : '') + '" data-page="' + i + '">' + i + '</div>';
  }
  
  if (endPage < totalPages) {
    if (endPage < totalPages - 1) html += '<div class="page-item disabled">...</div>';
    html += '<div class="page-item" data-page="' + totalPages + '">' + totalPages + '</div>';
  }
  
  html += '<div class="page-item' + (page >= totalPages ? ' disabled' : '') + '" data-page="' + (page + 1) + '">';
  html += '<i class="fas fa-chevron-right"></i></div>';
  
  var infoText = t('common.pageInfo')
    .replace('{total}', total)
    .replace('{current}', page)
    .replace('{totalPages}', totalPages);
  html += '<span class="page-info">' + infoText + '</span>';
  html += '</div>';
  
  container.innerHTML = html;
  
  var items = container.querySelectorAll('.page-item:not(.disabled)');
  for (var j = 0; j < items.length; j++) {
    (function(item) {
      item.addEventListener('click', function() {
        var p = parseInt(item.dataset.page);
        if (p && p !== page) onPageChange(p);
      });
    })(items[j]);
  }
}

// ==========================================
// 弹窗组件
// ==========================================
function showModal(title, content, options) {
  options = options || {};
  var large = options.large || false;
  var footer = options.footer || '';
  
  var existing = document.querySelector('.modal-overlay');
  if (existing) existing.remove();
  
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay show';
  
  var modalHtml = '<div class="modal' + (large ? ' modal-lg' : '') + '">';
  modalHtml += '<div class="modal-header">';
  modalHtml += '<h3>' + title + '</h3>';
  modalHtml += '<button class="modal-close" id="modalCloseBtn">&times;</button>';
  modalHtml += '</div>';
  modalHtml += '<div class="modal-body">' + content + '</div>';
  if (footer) modalHtml += '<div class="modal-footer">' + footer + '</div>';
  modalHtml += '</div>';
  
  overlay.innerHTML = modalHtml;
  document.body.appendChild(overlay);
  
  overlay.querySelector('#modalCloseBtn').addEventListener('click', function() { overlay.remove(); });
  overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
  
  return overlay;
}

function closeModal() {
  var overlay = document.querySelector('.modal-overlay');
  if (overlay) overlay.remove();
}

// ==========================================
// 工具函数
// ==========================================
function getRiskLevelText(level) {
  var map = { 0: t('driving.riskLevel0'), 1: t('driving.riskLevel1'), 2: t('driving.riskLevel2'), 3: t('driving.riskLevel3') };
  return map[level] || t('driving.riskLevel0');
}

function getRiskLevelClass(level) {
  var map = { 0: 'risk-level-0', 1: 'risk-level-1', 2: 'risk-level-2', 3: 'risk-level-3' };
  return map[level] || 'risk-level-0';
}
