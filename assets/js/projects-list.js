/**
 * ============================================================
 * PROJECTS ARCHIVE JAVASCRIPT (projects-list.js)
 * Live Search, Category Filtering, Thumbnail Carousel & Previews
 * Direct Client Website Redirection (target="_blank")
 * ============================================================
 */

'use strict';

(function initProjectsArchive() {
  const grid = document.getElementById('projectsGrid');
  const emptyState = document.getElementById('projectsEmpty');
  const searchInput = document.getElementById('projectSearch');
  const searchClear = document.getElementById('searchClear');
  const filterPillsContainer = document.getElementById('filterPills');
  const resultsCountEl = document.getElementById('resultsCount');

  if (!grid) return;

  let allProjects = [];
  let currentFilter = 'all';
  let searchQuery = '';
  let thumbTimers = [];

  // 1. Fetch Projects Data
  fetch('assets/data/all-projects.json')
    .then((res) => {
      if (!res.ok) throw new Error('Failed to load projects data');
      return res.json();
    })
    .then((data) => {
      allProjects = data;
      renderFilterPills();
      applyFilterAndSearch();
    })
    .catch((err) => {
      console.error('Error loading projects:', err);
      grid.innerHTML = `
        <div class="projects-empty visible" style="grid-column: 1 / -1;">
          <h3 class="projects-empty__title">Unable to load projects</h3>
          <p class="projects-empty__desc">There was an issue fetching the projects archive. Please refresh or try again later.</p>
        </div>
      `;
    });

  // 2. Define Category Definitions
  const categories = [
    { id: 'all', label: 'All Projects', matcher: () => true },
    {
      id: 'wordpress',
      label: 'WordPress',
      matcher: (p) =>
        (p.category && p.category.includes('wordpress')) ||
        (p.platform && p.platform.toLowerCase() === 'wordpress')
    },
    {
      id: 'ecommerce',
      label: 'E-Commerce',
      matcher: (p) =>
        (p.category && (p.category.includes('ecom') || p.category.includes('shopify'))) ||
        (p.domain && /commerce|shop|store|apparel/i.test(p.domain)) ||
        (p.platform && p.platform.toLowerCase() === 'shopify')
    },
    {
      id: 'duda',
      label: 'Duda Platform',
      matcher: (p) =>
        (p.category && p.category.includes('duda')) ||
        (p.platform && p.platform.toLowerCase() === 'duda')
    },
    {
      id: 'shopify',
      label: 'Shopify',
      matcher: (p) =>
        (p.category && p.category.includes('shopify')) ||
        (p.platform && p.platform.toLowerCase() === 'shopify')
    },
    {
      id: 'webflow',
      label: 'Webflow',
      matcher: (p) =>
        (p.category && p.category.includes('webflow')) ||
        (p.platform && p.platform.toLowerCase() === 'webflow')
    },
    {
      id: 'api',
      label: 'API & Integrations',
      matcher: (p) =>
        (p.category && p.category.includes('api')) ||
        (p.tech && p.tech.some((t) => /api|salesforce|cURL|webhook|brevo|calendly/i.test(t))) ||
        (p.description && /api|integration|intellikid|brevo|calendly/i.test(p.description))
    }
  ];

  // 3. Render Filter Pills with dynamic counts
  function renderFilterPills() {
    if (!filterPillsContainer) return;

    filterPillsContainer.innerHTML = categories
      .map((cat) => {
        const count = allProjects.filter(cat.matcher).length;
        const isActive = cat.id === currentFilter ? 'active' : '';
        return `
          <button 
            type="button" 
            class="filter-pill ${isActive}" 
            data-category="${cat.id}"
            role="tab"
            aria-selected="${cat.id === currentFilter}"
          >
            ${cat.label}
            <span class="filter-pill__count">${count}</span>
          </button>
        `;
      })
      .join('');

    filterPillsContainer.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const catId = btn.dataset.category;
        if (currentFilter === catId) return;

        currentFilter = catId;
        filterPillsContainer.querySelectorAll('.filter-pill').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');

        applyFilterAndSearch();
      });
    });
  }

  // 4. Filter and Search Logic
  function applyFilterAndSearch() {
    const activeCategoryDef =
      categories.find((c) => c.id === currentFilter) || categories[0];
    const cleanQuery = searchQuery.trim().toLowerCase();

    const filtered = allProjects.filter((project) => {
      const matchesCategory = activeCategoryDef.matcher(project);
      if (!matchesCategory) return false;

      if (!cleanQuery) return true;

      const inName = project.name && project.name.toLowerCase().includes(cleanQuery);
      const inDomain = project.domain && project.domain.toLowerCase().includes(cleanQuery);
      const inPlatform = project.platform && project.platform.toLowerCase().includes(cleanQuery);
      const inCountry = project.country && project.country.toLowerCase().includes(cleanQuery);
      const inLocation = project.location && project.location.toLowerCase().includes(cleanQuery);
      const inDesc = project.description && project.description.toLowerCase().includes(cleanQuery);
      const inTech =
        Array.isArray(project.tech) &&
        project.tech.some((t) => t.toLowerCase().includes(cleanQuery));

      return inName || inDomain || inPlatform || inCountry || inLocation || inDesc || inTech;
    });

    renderProjects(filtered);
    updateResultsCount(filtered.length);
  }

  // Normalize thumbnails from `thumbnails` array or `thumbnail` string
  function getProjectThumbnails(project) {
    const list = [];

    if (Array.isArray(project.thumbnails)) {
      project.thumbnails.forEach((item, idx) => {
        if (typeof item === 'string' && item.trim()) {
          list.push({
            src: item.trim(),
            alt: `${project.name} preview ${idx + 1}`
          });
        } else if (item && typeof item === 'object' && item.src && item.src.trim()) {
          list.push({
            src: item.src.trim(),
            alt: item.alt || `${project.name} preview ${idx + 1}`
          });
        }
      });
    }

    if (!list.length && typeof project.thumbnail === 'string' && project.thumbnail.trim()) {
      list.push({
        src: project.thumbnail.trim(),
        alt: `${project.name} preview`
      });
    }

    return list;
  }

  // Build branded browser-frame fallback HTML
  function buildPlaceholderHtml(project) {
    const cleanHost = getHostname(project.url);
    const initials = getInitials(project.name);

    return `
      <div class="project-item__placeholder">
        <div class="project-item__placeholder-bar">
          <div class="placeholder-dots" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <span class="placeholder-url">${escapeHtml(cleanHost)}</span>
        </div>
        <div class="project-item__placeholder-body">
          <div class="placeholder-monogram" aria-hidden="true">${escapeHtml(initials)}</div>
          <div class="placeholder-title">${escapeHtml(project.name)}</div>
          <div class="placeholder-meta">${escapeHtml(project.platform || 'Web')} · ${escapeHtml(project.domain || 'Live Website')}</div>
        </div>
      </div>
    `;
  }

  // 5. Render Project Cards
  function renderProjects(projects) {
    clearThumbTimers();

    if (!projects.length) {
      grid.innerHTML = '';
      if (emptyState) emptyState.classList.add('visible');
      return;
    }

    if (emptyState) emptyState.classList.remove('visible');

    const html = projects
      .map((p, index) => {
        const locationText = p.country
          ? `${p.country}${p.location ? ' · ' + p.location : ''}`
          : 'Global';

        const techTagsHtml = Array.isArray(p.tech)
          ? p.tech
              .slice(0, 6)
              .map((tag) => `<span class="tech-tag">${escapeHtml(tag)}</span>`)
              .join('')
          : '';

        const thumbs = getProjectThumbnails(p);
        const hasThumbs = thumbs.length > 0;

        const mediaInnerHtml = hasThumbs
          ? `
            <div class="project-item__thumbs">
              ${thumbs
                .map(
                  (t, i) => `
                  <img
                    class="project-item__thumb${i === 0 ? ' active' : ''}"
                    src="${escapeHtml(t.src)}"
                    alt="${escapeHtml(t.alt)}"
                    width="720"
                    height="480"
                    loading="${index < 6 ? 'eager' : 'lazy'}"
                  />`
                )
                .join('')}
            </div>`
          : buildPlaceholderHtml(p);

        const dotsHtml =
          thumbs.length > 1
            ? `
            <div class="project-item__thumb-nav" aria-label="Image thumbnails for ${escapeHtml(p.name)}">
              ${thumbs
                .map(
                  (_, i) => `
                  <button
                    type="button"
                    class="thumb-dot${i === 0 ? ' active' : ''}"
                    aria-label="View image ${i + 1} for ${escapeHtml(p.name)}"
                    aria-pressed="${i === 0 ? 'true' : 'false'}"
                  ></button>`
                )
                .join('')}
            </div>`
            : '';

        return `
          <article class="project-item" data-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(p.name)}">
            <div class="project-item__media">
              <a
                href="${escapeHtml(p.url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="project-item__media-link"
                aria-label="Visit ${escapeHtml(p.name)} live website (opens in a new tab)"
              >
                ${mediaInnerHtml}
                <div class="project-item__overlay" aria-hidden="true">
                  <span>Visit Live Website</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                  </svg>
                </div>
              </a>
              ${dotsHtml}
            </div>

            <div class="project-item__content">
              <div class="project-item__header">
                <div class="project-item__badges">
                  <span class="badge-platform">${escapeHtml(p.platform || 'Web')}</span>
                  <span class="badge-country">
                    <span aria-hidden="true">📍</span> ${escapeHtml(locationText)}
                  </span>
                </div>
                <a
                  href="${escapeHtml(p.url)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="project-item__link-btn"
                  aria-label="Open ${escapeHtml(p.name)} in new tab"
                  title="Open live website"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                  </svg>
                </a>
              </div>

              <div class="project-item__body">
                <span class="project-item__domain">${escapeHtml(p.domain || 'Commercial Web')}</span>
                <h2 class="project-item__title">
                  <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
                    ${escapeHtml(p.name)}
                  </a>
                </h2>
                <p class="project-item__desc">${escapeHtml(p.description || '')}</p>
              </div>

              <div class="project-item__footer">
                <div class="project-item__tech-list" aria-label="Technologies used">
                  ${techTagsHtml}
                </div>
                <a
                  href="${escapeHtml(p.url)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="project-item__live-cta"
                >
                  Visit Live Website <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    grid.innerHTML = html;
    initImageFallbacks(projects);
    initThumbSwitchers();
  }

  // Graceful fallback if any configured thumbnail URL fails to load
  function initImageFallbacks(renderedProjects) {
    const projectById = new Map(renderedProjects.map((p) => [String(p.id), p]));

    grid.querySelectorAll('.project-item').forEach((card) => {
      const project = projectById.get(card.dataset.id);
      if (!project) return;

      const imgs = card.querySelectorAll('.project-item__thumb');
      if (!imgs.length) return;

      let failedCount = 0;
      imgs.forEach((img) => {
        img.addEventListener('error', () => {
          failedCount++;
          img.remove();
          if (failedCount >= imgs.length) {
            const thumbsWrap = card.querySelector('.project-item__thumbs');
            const navWrap = card.querySelector('.project-item__thumb-nav');
            if (navWrap) navWrap.remove();
            if (thumbsWrap) {
              thumbsWrap.outerHTML = buildPlaceholderHtml(project);
            }
          }
        });
      });
    });
  }

  // Thumbnail carousel switcher (matching index.html behavior)
  function initThumbSwitchers() {
    grid.querySelectorAll('.project-item').forEach((card) => {
      const thumbs = card.querySelectorAll('.project-item__thumb');
      const dots = card.querySelectorAll('.thumb-dot');
      if (thumbs.length <= 1) return;

      let current = 0;
      let timer;

      function goTo(i) {
        if (!thumbs[current] || !thumbs[i]) return;
        thumbs[current].classList.remove('active');
        if (dots[current]) {
          dots[current].classList.remove('active');
          dots[current].setAttribute('aria-pressed', 'false');
        }
        current = i;
        thumbs[current].classList.add('active');
        if (dots[current]) {
          dots[current].classList.add('active');
          dots[current].setAttribute('aria-pressed', 'true');
        }
      }

      function next() {
        goTo((current + 1) % thumbs.length);
      }

      function start() {
        stop();
        timer = setInterval(next, 2500);
        thumbTimers.push(timer);
      }

      function stop() {
        if (timer) clearInterval(timer);
      }

      dots.forEach((dot, i) => {
        dot.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          stop();
          goTo(i);
          start();
        });
      });

      card.addEventListener('mouseenter', stop);
      card.addEventListener('mouseleave', start);
      start();
    });
  }

  function clearThumbTimers() {
    thumbTimers.forEach((t) => clearInterval(t));
    thumbTimers = [];
  }

  // 6. Update Results Counter
  function updateResultsCount(count) {
    if (!resultsCountEl) return;
    resultsCountEl.innerHTML = `Showing <strong>${count}</strong> of ${allProjects.length} projects`;
  }

  // 7. Search Input Handlers
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      if (searchClear) {
        searchClear.classList.toggle('visible', searchQuery.length > 0);
      }
      applyFilterAndSearch();
    });
  }

  if (searchClear && searchInput) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      searchClear.classList.remove('visible');
      searchInput.focus();
      applyFilterAndSearch();
    });
  }

  // Helpers
  function getHostname(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url || 'live-site.com';
    }
  }

  function getInitials(name) {
    if (!name) return 'WEB';
    const words = String(name).trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
})();
