/* Fills the Caught Being Kind board from the public CareStream API. */
(function () {
  var API = 'https://wzfb4i68yh.execute-api.us-east-2.amazonaws.com';
  var root = document.getElementById('cbk-root');
  var feed = document.getElementById('cbk-feed');
  if (!root || !feed) return;

  var mode = root.getAttribute('data-mode') || 'home';
  var limit = mode === 'log' ? 200 : 5;

  var medal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path stroke-linecap="round" d="M7 6H5a3 3 0 0 0 3 4M17 6h2a3 3 0 0 1-3 4"/></svg>';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function safePhoto(url) {
    try {
      var parsed = new URL(url);
      if (parsed.protocol === 'https:') return parsed.href;
    } catch (err) { /* not a url */ }
    return '';
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || '').charAt(0) + (parts[1] || '').charAt(0)).toUpperCase() || 'K';
  }

  function card(event) {
    var article = el('article', 'cbk-card');
    var top = el('div', 'cbk-card-top');
    var badge = el('div', 'cbk-medal');
    badge.innerHTML = medal;
    var copy = el('div');
    copy.appendChild(el('div', 'cbk-kicker', 'Caught Being Kind'));
    copy.appendChild(el('h3', 'cbk-name', event.nurseName || 'A nurse'));
    var meta = el('div', 'cbk-meta');
    if (event.facility) meta.appendChild(el('span', 'cbk-pill', event.facility));
    var date = when(event.publishedAt);
    if (date) meta.appendChild(el('span', 'cbk-when', date));
    copy.appendChild(meta);
    top.appendChild(badge);
    top.appendChild(copy);
    article.appendChild(top);
    article.appendChild(el('p', 'cbk-body', event.body || ''));
    if (event.reply) {
      var reply = el('div', 'cbk-reply');
      reply.appendChild(el('span', 'cbk-reply-label', 'From the team'));
      reply.appendChild(el('p', '', event.reply));
      article.appendChild(reply);
    }
    return article;
  }

  function renderQuote(quote) {
    var slot = document.getElementById('cbk-quote');
    if (!slot) return;
    slot.textContent = '';
    if (!quote || !quote.text) return;
    var figure = el('figure', 'cbk-quote');
    var photo = safePhoto(quote.photoUrl);
    if (photo) {
      var img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      figure.appendChild(img);
    } else {
      figure.appendChild(el('div', 'cbk-quote-fallback', initials(quote.authorName)));
    }
    var words = el('div');
    words.appendChild(el('blockquote', '', quote.text));
    if (quote.authorName) words.appendChild(el('figcaption', '', quote.authorName));
    figure.appendChild(words);
    slot.appendChild(figure);
  }

  function render(data) {
    var events = (data && data.events) || [];
    feed.textContent = '';
    renderQuote(data && data.quote);
    if (!events.length) {
      feed.appendChild(el('p', 'cbk-empty', mode === 'log'
        ? 'The log is empty. The first kindness note will land here after it is shared.'
        : 'The board is ready. The first kindness note will show up here after it is shared.'));
      return;
    }
    events.forEach(function (event, index) {
      var node = card(event);
      node.style.animationDelay = (index * 70) + 'ms';
      feed.appendChild(node);
    });
    var all = document.getElementById('cbk-view-all');
    if (all && data.total > 5) all.textContent = 'View all (' + data.total + ')';
  }

  fetch(API + '/public/cbk?limit=' + limit, { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error('Board unavailable');
      return res.json();
    })
    .then(render)
    .catch(function () {
      feed.textContent = '';
      feed.appendChild(el('p', 'cbk-empty', 'The kindness board is taking a break. Refresh to try again.'));
    });
})();
