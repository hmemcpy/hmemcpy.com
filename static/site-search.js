    // Search — uses Pagefind JS API directly
    (async function() {
      var input   = document.getElementById('search-input');
      var results = document.getElementById('search-results');
      var pagefind;

      var toggle = document.querySelector('.search-toggle');
      var panel = document.getElementById('search-panel');
      function showSearch(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (open) {
          input.focus();
        } else {
          results.hidden = true;
        }
      }
      toggle.addEventListener('click', function() { showSearch(panel.hidden); });

      async function runSearch(query) {
        if (!query) { results.hidden = true; results.innerHTML = ''; return; }
        pagefind = pagefind || import('/pagefind/pagefind.js').then(async function(module) {
          await module.options({ excerptLength: 12 });
          return module;
        });
        var res = await (await pagefind).search(query);
        var hits = await Promise.all(res.results.slice(0, 8).map(function(r) { return r.data(); }));
        if (panel.hidden || input.value.trim() !== query) return;
        if (!hits.length) {
          results.innerHTML = '<li class="search-empty">No matching posts</li>';
          results.hidden = false;
          return;
        }
        results.innerHTML = hits.map(function(hit) {
          return '<li class="search-result"><a href="' + hit.url + '">'
            + '<span class="result-title">' + (hit.meta && hit.meta.title ? hit.meta.title : hit.url) + '</span>'
            + '<span class="result-excerpt">' + hit.excerpt + '</span>'
            + '</a></li>';
        }).join('');
        results.hidden = false;
      }

      var searchTimer;
      input.addEventListener('input', function() {
        var query = this.value.trim();
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(function() { runSearch(query).catch(function() {
          pagefind = null;
          if (panel.hidden) return;
          results.textContent = "Search is temporarily unavailable.";
          results.hidden = false;
        }); }, 120);
      });

      document.addEventListener('click', function(e) {
        if (!document.getElementById('header-search').contains(e.target)) {
          showSearch(false);
        }
      });

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && !panel.hidden) { showSearch(false); toggle.focus(); }
        if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.isContentEditable && document.activeElement !== input
            && document.activeElement.tagName !== 'INPUT'
            && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          showSearch(true);
        }
      });
    })();
