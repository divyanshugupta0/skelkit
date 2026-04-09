(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory() :
  typeof define === 'function' && define.amd ? define(factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, global.SkelKit = factory());
})(this, (function () { 'use strict';

  /**
   * SKELKIT — Zero-config automatic skeleton loading
   * 
   * Two modes:
   *   A) HTML mode  — Add `data-skelkit` attributes, skeletons auto-apply
   *   B) JS mode    — Call SkelKit.make() / SkelKit.generate() from script
   *
   * Attributes (HTML mode):
   *   data-skelkit             — Type: "text"|"circle"|"rect"|"card"|"image"|"button"
   *   data-skelkit-lines       — Number of text lines (default: 3)
   *   data-skelkit-width       — Explicit width
   *   data-skelkit-height      — Explicit height
   *   data-skelkit-radius      — Border radius
   *   data-skelkit-animation   — "shimmer"|"pulse"|"wave"
   *   data-skelkit-theme       — "light"|"dark"
   *   data-skelkit-color       — Custom background color
   *   data-skelkit-shimmer     — Custom shimmer/highlight color
   *   data-skelkit-count       — Repeat N times
   *   data-skelkit-delay       — Auto-reveal after ms (0 = manual)
   *
   * JS API:
   *   SkelKit.init(config)
   *   SkelKit.make(target, options)        — turn element(s) into skeletons via JS
   *   SkelKit.generate(target, children)   — inject skeleton shapes inside a container
   *   SkelKit.apply(el)                    — apply skeleton using data attributes
   *   SkelKit.reveal(target)
   *   SkelKit.revealAll()
   *   SkelKit.isLoading(target)
   *   SkelKit.refresh()
   *   SkelKit.setColor(bg, shimmer)        — set global colors
   *   SkelKit.destroy()
   */


  // ──────────────────────────────────────────────
  // Internal state
  // ──────────────────────────────────────────────
  var ATTR = 'data-skelkit';
  var _managed = new Map();
  var _defaults = {
    animation: 'shimmer',
    theme: 'light',
    lines: 3,
    autoInit: true,
    observeDOM: true,
    revealDelay: 0,
    color: null,       // custom skeleton bg color
    shimmer: null,     // custom shimmer highlight color
  };
  var _observer = null;
  var _initialized = false;

  // ──────────────────────────────────────────────
  // Utilities
  // ──────────────────────────────────────────────

  function parseOptions(el) {
    var type = el.getAttribute(ATTR) || 'rect';
    return {
      type: type,
      lines: parseInt(el.getAttribute(ATTR + '-lines') || _defaults.lines, 10),
      width: el.getAttribute(ATTR + '-width') || null,
      height: el.getAttribute(ATTR + '-height') || null,
      radius: el.getAttribute(ATTR + '-radius') || null,
      animation: el.getAttribute(ATTR + '-animation') || _defaults.animation,
      theme: el.getAttribute(ATTR + '-theme') || _defaults.theme,
      color: el.getAttribute(ATTR + '-color') || _defaults.color,
      shimmerColor: el.getAttribute(ATTR + '-shimmer') || _defaults.shimmer,
      count: parseInt(el.getAttribute(ATTR + '-count') || '1', 10),
      delay: parseInt(el.getAttribute(ATTR + '-delay') || _defaults.revealDelay, 10),
    };
  }

  function mergeOpts(jsOpts) {
    return {
      type: jsOpts.type || 'rect',
      lines: jsOpts.lines || _defaults.lines,
      width: jsOpts.width || null,
      height: jsOpts.height || null,
      radius: jsOpts.radius || null,
      animation: jsOpts.animation || _defaults.animation,
      theme: jsOpts.theme || _defaults.theme,
      color: jsOpts.color || _defaults.color,
      shimmerColor: jsOpts.shimmerColor || jsOpts.shimmer || _defaults.shimmer,
      count: jsOpts.count || 1,
      delay: jsOpts.delay || _defaults.revealDelay,
    };
  }

  function dim(val) {
    if (val === null || val === undefined) return null;
    return isNaN(val) ? val : val + 'px';
  }

  function resolveElements(target) {
    if (typeof target === 'string') {
      return Array.from(document.querySelectorAll(target));
    }
    if (target instanceof HTMLElement) {
      return [target];
    }
    if (target instanceof NodeList || Array.isArray(target)) {
      return Array.from(target);
    }
    return [];
  }

  function applyCustomColors(el, opts) {
    if (opts.color) {
      el.style.setProperty('--skelkit-bg', opts.color);
    }
    if (opts.shimmerColor) {
      el.style.setProperty('--skelkit-shimmer', opts.shimmerColor);
    }
  }

  // ──────────────────────────────────────────────
  // Skeleton Builders
  // ──────────────────────────────────────────────

  function buildRectSkeleton(el, opts) {
    var animClass = 'skelkit-' + opts.animation;
    el.classList.add('skelkit-skeleton', animClass);

    if (opts.type === 'circle') {
      el.classList.add('skelkit-circle');
    }

    if (opts.width) el.style.width = dim(opts.width);
    if (opts.height) el.style.height = dim(opts.height);
    if (opts.radius) el.style.setProperty('--skelkit-radius', dim(opts.radius));

    applyCustomColors(el, opts);

    if (!opts.height && el.offsetHeight < 8) {
      el.style.minHeight = opts.type === 'circle' ? '48px' : '20px';
      if (opts.type === 'circle' && !opts.width) {
        el.style.minWidth = '48px';
      }
    }
  }

  function buildTextSkeleton(el, opts) {
    var animClass = 'skelkit-' + opts.animation;
    var originalContent = el.innerHTML;
    _managed.get(el).originalContent = originalContent;

    el.innerHTML = '';
    el.classList.add('skelkit-skeleton');
    el.style.background = 'transparent';
    el.style.textIndent = '0';

    var wrapper = document.createElement('div');
    wrapper.className = 'skelkit-text-wrapper';

    for (var i = 0; i < opts.lines; i++) {
      var line = document.createElement('div');
      line.className = 'skelkit-text-line ' + animClass;

      applyCustomColors(line, opts);

      if (i < opts.lines - 1) {
        var w = 85 + Math.floor(Math.random() * 15);
        line.style.width = w + '%';
      }
      wrapper.appendChild(line);
    }

    el.appendChild(wrapper);
    if (opts.width) el.style.width = dim(opts.width);
  }

  function buildCardSkeleton(el, opts) {
    var animClass = 'skelkit-' + opts.animation;
    var originalContent = el.innerHTML;
    _managed.get(el).originalContent = originalContent;

    el.innerHTML = '';
    el.classList.add('skelkit-skeleton');
    el.style.background = 'transparent';
    el.style.textIndent = '0';

    var wrapper = document.createElement('div');
    wrapper.className = 'skelkit-card-wrapper';

    var imgBlock = document.createElement('div');
    imgBlock.className = 'skelkit-card-image ' + animClass;
    if (opts.height) imgBlock.style.height = dim(opts.height);
    applyCustomColors(imgBlock, opts);
    wrapper.appendChild(imgBlock);

    var textWrapper = document.createElement('div');
    textWrapper.className = 'skelkit-text-wrapper';

    var textLines = Math.max(opts.lines, 2);
    for (var i = 0; i < textLines; i++) {
      var line = document.createElement('div');
      line.className = 'skelkit-text-line ' + animClass;
      applyCustomColors(line, opts);
      if (i === 0) {
        line.style.width = '60%';
        line.style.height = '18px';
      }
      textWrapper.appendChild(line);
    }

    wrapper.appendChild(textWrapper);
    el.appendChild(wrapper);
  }

  function buildSkeleton(el, opts) {
    switch (opts.type) {
      case 'text':
        buildTextSkeleton(el, opts);
        break;
      case 'card':
        buildCardSkeleton(el, opts);
        break;
      case 'circle':
      case 'rect':
      case 'image':
      case 'button':
      default:
        buildRectSkeleton(el, opts);
        break;
    }
  }

  // ──────────────────────────────────────────────
  // Core API — HTML mode (data attributes)
  // ──────────────────────────────────────────────

  function apply(el) {
    if (!(el instanceof HTMLElement)) return;
    if (_managed.has(el)) return;

    var opts = parseOptions(el);

    _managed.set(el, {
      originalClasses: Array.from(el.classList),
      originalStyles: el.getAttribute('style') || '',
      originalContent: null,
      type: opts.type,
      options: opts,
    });

    if (opts.count > 1) {
      var parent = el.parentNode;
      for (var i = 1; i < opts.count; i++) {
        var clone = el.cloneNode(true);
        clone.removeAttribute(ATTR + '-count');
        parent.insertBefore(clone, el.nextSibling);
        var cloneOpts = Object.assign({}, opts, { count: 1 });
        _managed.set(clone, {
          originalClasses: [],
          originalStyles: '',
          originalContent: null,
          type: cloneOpts.type,
          options: cloneOpts,
          isClone: true,
        });
        buildSkeleton(clone, cloneOpts);
      }
    }

    buildSkeleton(el, opts);

    if (opts.delay > 0) {
      setTimeout(function () {
        reveal(el);
      }, opts.delay);
    }
  }

  // ──────────────────────────────────────────────
  // Core API — JS mode (fully programmatic)
  // ──────────────────────────────────────────────

  /**
   * SkelKit.make(target, options)
   *
   * Turn any element(s) into a skeleton entirely from JavaScript.
   * No data attributes needed.
   *
   * @param {string|HTMLElement|NodeList|Array} target — selector, element, or list
   * @param {Object} options
   *   type       — "rect"|"circle"|"text"|"card"|"image"|"button"  (default: "rect")
   *   animation  — "shimmer"|"pulse"|"wave"                        (default: "shimmer")
   *   width      — CSS width    (e.g. "200px", "100%")
   *   height     — CSS height
   *   radius     — border-radius
   *   color      — custom skeleton background color
   *   shimmerColor — custom shimmer highlight color
   *   lines      — number of text lines (for "text" and "card")
   *   delay      — auto-reveal after N ms (0 = manual)
   *
   * Example:
   *   SkelKit.make('#my-card', { type: 'card', animation: 'pulse', color: '#3b1d6e' });
   *   SkelKit.make('.avatars', { type: 'circle', width: '64px', height: '64px' });
   */
  function make(target, options) {
    var elements = resolveElements(target);
    var opts = mergeOpts(options || {});

    elements.forEach(function (el) {
      if (_managed.has(el)) return;

      _managed.set(el, {
        originalClasses: Array.from(el.classList),
        originalStyles: el.getAttribute('style') || '',
        originalContent: null,
        type: opts.type,
        options: opts,
      });

      buildSkeleton(el, opts);

      if (opts.delay > 0) {
        setTimeout(function () {
          reveal(el);
        }, opts.delay);
      }
    });
  }

  /**
   * SkelKit.auto(target, options?)
   *
   * Auto-detect an element's current size and border-radius,
   * then apply a skeleton overlay matching those dimensions.
   * The user only needs to choose animation, color, or theme.
   *
   * @param {string|HTMLElement|NodeList|Array} target
   * @param {Object} options (all optional)
   *   animation    — "shimmer"|"pulse"|"wave"
   *   color        — custom skeleton bg
   *   shimmerColor — custom shimmer highlight
   *   theme        — "light"|"dark"
   *
   * Example:
   *   SkelKit.auto('#profile-pic');  // reads size automatically
   *   SkelKit.auto('.card', { animation: 'pulse', color: '#1a1a2e' });
   */
  function auto(target, options) {
    var elements = resolveElements(target);
    var userOpts = options || {};

    elements.forEach(function (el) {
      if (_managed.has(el)) return;

      // Read the element's computed styles
      var computed = window.getComputedStyle(el);
      var w = el.offsetWidth;
      var h = el.offsetHeight;
      var br = computed.borderRadius;

      // Detect if it's circular
      var isCircle = false;
      if (br) {
        var brVal = parseInt(br, 10);
        if (br === '50%' || (brVal > 0 && w === h && brVal >= w / 2)) {
          isCircle = true;
        }
      }

      var opts = mergeOpts({
        type: isCircle ? 'circle' : 'rect',
        width: w + 'px',
        height: h + 'px',
        radius: br || null,
        animation: userOpts.animation || _defaults.animation,
        color: userOpts.color || _defaults.color,
        shimmerColor: userOpts.shimmerColor || userOpts.shimmer || _defaults.shimmer,
        theme: userOpts.theme || _defaults.theme,
        delay: userOpts.delay || 0,
      });

      _managed.set(el, {
        originalClasses: Array.from(el.classList),
        originalStyles: el.getAttribute('style') || '',
        originalContent: el.innerHTML || null,
        type: opts.type,
        options: opts,
      });

      // Clear inner content so skeleton shows cleanly
      el.innerHTML = '';

      buildSkeleton(el, opts);

      if (opts.delay > 0) {
        setTimeout(function () {
          reveal(el);
        }, opts.delay);
      }
    });
  }

  /**
   * SkelKit.generate(target, children)
   *
   * Inject skeleton child shapes inside a container, entirely from JS.
   * Useful for building complex skeleton layouts programmatically.
   *
   * @param {string|HTMLElement} target — container selector or element
   * @param {Array<Object>} children — array of skeleton descriptors:
   *   { type, width, height, radius, color, shimmerColor, animation, lines, style }
   *   `style` is an object of extra CSS properties to apply.
   *
   * Example:
   *   SkelKit.generate('#user-card', [
   *     { type: 'circle', width: '56px', height: '56px' },
   *     { type: 'rect', width: '120px', height: '16px', radius: '4px' },
   *     { type: 'rect', width: '80px', height: '12px', radius: '4px' },
   *   ]);
   */
  function generate(target, children) {
    var containers = resolveElements(target);

    containers.forEach(function (container) {
      // Save original content
      var originalContent = container.innerHTML;
      container.innerHTML = '';

      // Track the container so we can restore on reveal
      if (!_managed.has(container)) {
        _managed.set(container, {
          originalClasses: Array.from(container.classList),
          originalStyles: container.getAttribute('style') || '',
          originalContent: originalContent,
          type: 'generated',
          options: {},
          generatedChildren: [],
        });
      }

      var meta = _managed.get(container);

      children.forEach(function (childDesc) {
        var child = document.createElement('div');
        var opts = mergeOpts(childDesc);

        // Apply base dimensions from descriptor
        if (childDesc.width) child.style.width = dim(childDesc.width);
        if (childDesc.height) child.style.height = dim(childDesc.height);
        if (childDesc.radius) child.style.borderRadius = dim(childDesc.radius);

        // Apply extra inline styles
        if (childDesc.style && typeof childDesc.style === 'object') {
          Object.keys(childDesc.style).forEach(function (prop) {
            child.style[prop] = childDesc.style[prop];
          });
        }

        container.appendChild(child);

        // Register the child element
        _managed.set(child, {
          originalClasses: [],
          originalStyles: '',
          originalContent: null,
          type: opts.type,
          options: opts,
          isGeneratedChild: true,
        });

        buildSkeleton(child, opts);
        meta.generatedChildren.push(child);
      });
    });
  }

  // ──────────────────────────────────────────────
  // Reveal
  // ──────────────────────────────────────────────

  function reveal(target) {
    var elements = resolveElements(target);

    elements.forEach(function (el) {
      var meta = _managed.get(el);
      if (!meta) return;

      // If this is a generated container, clean up children first
      if (meta.generatedChildren) {
        meta.generatedChildren.forEach(function (child) {
          _managed.delete(child);
        });
      }

      el.classList.remove(
        'skelkit-skeleton',
        'skelkit-shimmer',
        'skelkit-pulse',
        'skelkit-wave',
        'skelkit-circle'
      );

      // Clear custom color properties
      el.style.removeProperty('--skelkit-bg');
      el.style.removeProperty('--skelkit-shimmer');

      if (meta.originalStyles) {
        el.setAttribute('style', meta.originalStyles);
      } else {
        el.removeAttribute('style');
      }

      if (meta.originalContent !== null) {
        el.innerHTML = meta.originalContent;
      }

      if (meta.isClone || meta.isGeneratedChild) {
        el.remove();
      } else {
        el.classList.add('skelkit-reveal');
        el.addEventListener('animationend', function handler() {
          el.classList.remove('skelkit-reveal');
          el.removeEventListener('animationend', handler);
        });
      }

      _managed.delete(el);
    });
  }

  function revealAll() {
    var all = Array.from(_managed.keys());
    all.forEach(function (el) {
      reveal(el);
    });
  }

  function isLoading(target) {
    var elements = resolveElements(target);
    return elements.some(function (el) {
      return _managed.has(el);
    });
  }

  function refresh() {
    var elements = document.querySelectorAll('[' + ATTR + ']');
    elements.forEach(function (el) {
      apply(el);
    });
  }

  // ──────────────────────────────────────────────
  // State Views (Error 404 & Offline)
  // ──────────────────────────────────────────────

  function renderState(target, opts) {
    var elements = resolveElements(target);
    elements.forEach(function (el) {
      if (_managed.has(el)) {
        reveal(el);
      }
      el.innerHTML = '';
      el.classList.add('skelkit-reveal');
      
      var view = document.createElement('div');
      view.className = 'skelkit-state-view';
      
      // Apply custom colors if provided
      if (opts.bg) view.style.backgroundColor = opts.bg;
      if (opts.textColor) view.style.color = opts.textColor;

      var iconStyle = opts.iconColor ? ' style="color: ' + opts.iconColor + ';"' : '';
      
      var html = '<div class="skelkit-state-icon"' + iconStyle + '>' + opts.icon + '</div>' + 
                 '<div class="skelkit-state-title">' + opts.title + '</div>' + 
                 '<div class="skelkit-state-desc">' + opts.desc + '</div>';
                 
      if (opts.buttonText) {
        var btnStyle = '';
        if (opts.buttonBg) btnStyle += 'background-color: ' + opts.buttonBg + ';';
        if (opts.buttonTextColor) btnStyle += 'color: ' + opts.buttonTextColor + ';';
        if (btnStyle) btnStyle = ' style="' + btnStyle + '"';
        
        html += '<button class="skelkit-state-btn"' + btnStyle + '>' + opts.buttonText + '</button>';
      }
      
      view.innerHTML = html;
      
      if (opts.buttonText && opts.onAction) {
        view.querySelector('button').addEventListener('click', opts.onAction);
      }
      
      el.appendChild(view);
    });
  }

  /**
   * Show a 404 Not Found state inside the target element(s)
   * Options: icon, title, desc, buttonText, onAction, bg, textColor, iconColor, buttonBg, buttonTextColor
   */
  function error404(target, options) {
    var opts = options || {};
    opts.icon = opts.icon || '404';
    opts.title = opts.title || 'Page Not Found';
    opts.desc = opts.desc || 'The content you are looking for does not exist or has been moved.';
    opts.buttonText = opts.buttonText !== undefined ? opts.buttonText : 'Go Back';
    opts.onAction = opts.onAction || function() { window.history.back(); };
    
    renderState(target, opts);
  }

  /**
   * Show an Offline / Network Error state inside the target element(s)
   * Options: icon, title, desc, buttonText, onAction, bg, textColor, iconColor, buttonBg, buttonTextColor
   */
  function offline(target, options) {
    var opts = options || {};
    opts.icon = opts.icon || '📶';
    opts.title = opts.title || 'You are Offline';
    opts.desc = opts.desc || 'Please check your internet connection and try again.';
    opts.buttonText = opts.buttonText !== undefined ? opts.buttonText : 'Retry';
    opts.onAction = opts.onAction || function() { window.location.reload(); };
    
    renderState(target, opts);
  }

  // ──────────────────────────────────────────────
  // Color API
  // ──────────────────────────────────────────────

  /**
   * SkelKit.setColor(bg, shimmer)
   *
   * Set the global skeleton colors. Affects all future skeletons
   * and updates all currently visible ones.
   *
   * @param {string} bg      — background color (e.g. "#2d1b69", "rgba(0,0,0,0.1)")
   * @param {string} shimmer — shimmer highlight color (optional)
   *
   * Example:
   *   SkelKit.setColor('#1a1a2e', '#16213e');
   *   SkelKit.setColor('rgba(99, 102, 241, 0.15)', 'rgba(99, 102, 241, 0.3)');
   */
  function setColor(bg, shimmer) {
    if (bg) {
      _defaults.color = bg;
      document.documentElement.style.setProperty('--skelkit-bg', bg);
    }
    if (shimmer) {
      _defaults.shimmer = shimmer;
      document.documentElement.style.setProperty('--skelkit-shimmer', shimmer);
    }

    // Update all currently managed elements
    _managed.forEach(function (meta, el) {
      if (bg) el.style.setProperty('--skelkit-bg', bg);
      if (shimmer) el.style.setProperty('--skelkit-shimmer', shimmer);

      // Also update generated text lines / card image children
      var innerLines = el.querySelectorAll('.skelkit-text-line, .skelkit-card-image');
      innerLines.forEach(function (child) {
        if (bg) child.style.setProperty('--skelkit-bg', bg);
        if (shimmer) child.style.setProperty('--skelkit-shimmer', shimmer);
      });
    });
  }

  // ──────────────────────────────────────────────
  // Init / Destroy
  // ──────────────────────────────────────────────

  function init(config) {
    if (_initialized) return;
    _initialized = true;

    if (config && typeof config === 'object') {
      Object.keys(config).forEach(function (key) {
        if (_defaults.hasOwnProperty(key)) {
          _defaults[key] = config[key];
        }
      });
    }

    // Apply global colors from config
    if (_defaults.color) {
      document.documentElement.style.setProperty('--skelkit-bg', _defaults.color);
    }
    if (_defaults.shimmer) {
      document.documentElement.style.setProperty('--skelkit-shimmer', _defaults.shimmer);
    }

    refresh();

    if (_defaults.observeDOM && typeof MutationObserver !== 'undefined') {
      _observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.type === 'childList' && m.addedNodes.length > 0) {
            m.addedNodes.forEach(function (node) {
              if (node.nodeType === 1) {
                if (node.hasAttribute && node.hasAttribute(ATTR)) {
                  apply(node);
                }
                if (node.querySelectorAll) {
                  var nested = node.querySelectorAll('[' + ATTR + ']');
                  nested.forEach(function (child) {
                    apply(child);
                  });
                }
              }
            });
          }
        });
      });

      _observer.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }
  }

  function destroy() {
    revealAll();
    if (_observer) {
      _observer.disconnect();
      _observer = null;
    }
    // Clean up global color overrides
    document.documentElement.style.removeProperty('--skelkit-bg');
    document.documentElement.style.removeProperty('--skelkit-shimmer');
    _initialized = false;
  }

  // ──────────────────────────────────────────────
  // Chainable Builder — SkelKit.select()
  // ──────────────────────────────────────────────

  /**
   * SkeletonBuilder — fluent/chainable API
   *
   * Usage:
   *   SkelKit.select('#card')
   *     .type('rect')
   *     .size('200px', '40px')
   *     .color('#312e81', '#4338ca')
   *     .animation('shimmer')
   *     .radius('8px')
   *     .show();
   *
   *   SkelKit.select('.avatar')
   *     .circle('56px')
   *     .color('#1a1a2e')
   *     .pulse()
   *     .show();
   *
   *   SkelKit.select('#text-block')
   *     .text(4)
   *     .wave()
   *     .show();
   */
  function SkeletonBuilder(target) {
    this._target = target;
    this._opts = {
      type: 'rect',
      animation: _defaults.animation,
      theme: _defaults.theme,
      lines: _defaults.lines,
      width: null,
      height: null,
      radius: null,
      color: _defaults.color,
      shimmerColor: _defaults.shimmer,
      count: 1,
      delay: 0,
    };
  }

  // Skeleton type
  SkeletonBuilder.prototype.type = function (t) {
    this._opts.type = t;
    return this;
  };

  // Shorthand: .rect()
  SkeletonBuilder.prototype.rect = function () {
    this._opts.type = 'rect';
    return this;
  };

  // Shorthand: .circle(size?) — if size given, sets both width & height
  SkeletonBuilder.prototype.circle = function (size) {
    this._opts.type = 'circle';
    if (size) {
      this._opts.width = size;
      this._opts.height = size;
    }
    return this;
  };

  // Shorthand: .text(lines?)
  SkeletonBuilder.prototype.text = function (lines) {
    this._opts.type = 'text';
    if (lines !== undefined) this._opts.lines = lines;
    return this;
  };

  // Shorthand: .card(lines?)
  SkeletonBuilder.prototype.card = function (lines) {
    this._opts.type = 'card';
    if (lines !== undefined) this._opts.lines = lines;
    return this;
  };

  // Dimensions
  SkeletonBuilder.prototype.width = function (w) {
    this._opts.width = w;
    return this;
  };

  SkeletonBuilder.prototype.height = function (h) {
    this._opts.height = h;
    return this;
  };

  SkeletonBuilder.prototype.size = function (w, h) {
    this._opts.width = w;
    this._opts.height = h || w;
    return this;
  };

  // Border radius
  SkeletonBuilder.prototype.radius = function (r) {
    this._opts.radius = r;
    return this;
  };

  // Animation
  SkeletonBuilder.prototype.animation = function (a) {
    this._opts.animation = a;
    return this;
  };

  // Shorthand animation setters
  SkeletonBuilder.prototype.shimmer = function () {
    this._opts.animation = 'shimmer';
    return this;
  };

  SkeletonBuilder.prototype.typing = function () {
    this._opts.animation = 'typing';
    return this;
  };

  SkeletonBuilder.prototype.pulse = function () {
    this._opts.animation = 'pulse';
    return this;
  };

  SkeletonBuilder.prototype.wave = function () {
    this._opts.animation = 'wave';
    return this;
  };

  // Colors
  SkeletonBuilder.prototype.color = function (bg, shimmerHighlight) {
    this._opts.color = bg;
    if (shimmerHighlight) this._opts.shimmerColor = shimmerHighlight;
    return this;
  };

  // Theme
  SkeletonBuilder.prototype.theme = function (t) {
    this._opts.theme = t;
    return this;
  };

  SkeletonBuilder.prototype.dark = function () {
    this._opts.theme = 'dark';
    return this;
  };

  SkeletonBuilder.prototype.light = function () {
    this._opts.theme = 'light';
    return this;
  };

  // Lines (for text/card)
  SkeletonBuilder.prototype.lines = function (n) {
    this._opts.lines = n;
    return this;
  };

  // Auto-reveal delay
  SkeletonBuilder.prototype.delay = function (ms) {
    this._opts.delay = ms;
    return this;
  };

  // Count (repeat N times)
  SkeletonBuilder.prototype.count = function (n) {
    this._opts.count = n;
    return this;
  };

  // ── Terminal methods (apply the skeleton) ──

  /**
   * .auto() — auto-detect the element's size and apply skeleton.
   * Ignores .size() / .width() / .height() — reads from the DOM.
   * Respects .color(), .animation(), .theme() etc.
   */
  SkeletonBuilder.prototype.auto = function () {
    auto(this._target, this._opts);
    return this;
  };

  /**
   * .show() — apply the skeleton with all chained options
   * Returns the builder so you can still call .reveal() later
   */
  SkeletonBuilder.prototype.show = function () {
    make(this._target, this._opts);
    return this;
  };

  /**
   * .reveal() — remove the skeleton from the target
   */
  SkeletonBuilder.prototype.reveal = function () {
    reveal(this._target);
    return this;
  };

  /**
   * .isLoading() — check if target is still showing skeleton
   */
  SkeletonBuilder.prototype.isLoading = function () {
    return isLoading(this._target);
  };

  /**
   * .error404() — show 404 state
   */
  SkeletonBuilder.prototype.error404 = function (opts) {
    error404(this._target, opts);
    return this;
  };

  /**
   * .offline() — show offline state
   */
  SkeletonBuilder.prototype.offline = function (opts) {
    offline(this._target, opts);
    return this;
  };

  /**
   * SkelKit.select(target) — start a chainable builder
   */
  function select(target) {
    return new SkeletonBuilder(target);
  }

  // ──────────────────────────────────────────────
  // Auto-init on DOMContentLoaded
  // ──────────────────────────────────────────────
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        if (_defaults.autoInit) init();
      });
    } else {
      if (_defaults.autoInit) {
        setTimeout(function () {
          if (!_initialized) init();
        }, 0);
      }
    }
  }

  // ──────────────────────────────────────────────
  // Public API
  // ──────────────────────────────────────────────
  var SkelKit = {
    init: init,
    apply: apply,
    make: make,
    auto: auto,
    generate: generate,
    select: select,
    reveal: reveal,
    revealAll: revealAll,
    refresh: refresh,
    isLoading: isLoading,
    setColor: setColor,
    error404: error404,
    offline: offline,
    destroy: destroy,
    version: '1.0.0',
  };

  return SkelKit;

}));
//# sourceMappingURL=skelkit.umd.js.map
