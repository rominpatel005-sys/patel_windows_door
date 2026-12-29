/**
 * PATEL WINDOWS & DOORS LTD — Shared Inquiry Email & Homepage Tracker
 * Sends every submitted inquiry to patelwindowsdoor@gmail.com via FormSubmit AJAX
 * and persists inquiries in localStorage for the Home Page Inquiry Tracker.
 */
(function () {
  'use strict';

  var TARGET_EMAIL = 'patelwindowsdoor@gmail.com';
  var STORAGE_KEY = 'patel_inquiries';
  // Paste your free Web3Forms access key (from https://web3forms.com for patelwindowsdoor@gmail.com)
  // When set, emails send in <1s directly via Web3Forms instead of FormSubmit.
  var WEB3FORMS_ACCESS_KEY = '';
  var WEB3FORMS_URL = 'https://api.web3forms.com/submit';
  var FORMSUBMIT_URL = 'https://formsubmit.co/ajax/' + TARGET_EMAIL;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getInquiries() {
    try {
      var data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function saveInquiry(entry) {
    var list = getInquiries();
    list.unshift({
      id: entry.id,
      product: entry.product,
      message: entry.message,
      page: entry.page,
      date: entry.date,
      emailSent: entry.emailSent === true
    });
    if (list.length > 100) list = list.slice(0, 100);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
    return list;
  }

  function updateInquiryStatus(id, emailSent) {
    var list = getInquiries();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].emailSent = emailSent === true;
        break;
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function buildMailtoUrl(subject, body) {
    return 'mailto:' + TARGET_EMAIL
      + '?subject=' + encodeURIComponent(subject || 'Website Inquiry')
      + '&body=' + encodeURIComponent(body || '');
  }

  function postToEmailService(payload) {
    var useWeb3Forms = Boolean(WEB3FORMS_ACCESS_KEY && WEB3FORMS_ACCESS_KEY.trim());
    var endpoint = useWeb3Forms ? WEB3FORMS_URL : FORMSUBMIT_URL;
    var bodyObj = Object.assign({}, payload);

    if (useWeb3Forms) {
      bodyObj.access_key = WEB3FORMS_ACCESS_KEY.trim();
      bodyObj.subject = bodyObj._subject || 'New Website Submission';
      bodyObj.from_name = 'Patel Windows & Doors Website';
      if (bodyObj._replyto) bodyObj.replyto = bodyObj._replyto;
      delete bodyObj._subject;
      delete bodyObj._replyto;
      delete bodyObj._template;
      delete bodyObj._captcha;
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function () { controller.abort(); }, 10000) : null;

    var fetchOpts = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(bodyObj)
    };
    if (controller) fetchOpts.signal = controller.signal;

    return fetch(endpoint, fetchOpts).then(function (res) {
      if (timeoutId) clearTimeout(timeoutId);
      return res.json().catch(function () {
        return { success: res.ok, message: '' };
      }).then(function (data) {
        var successVal = data && data.success;
        var ok = res.ok && (successVal === true || successVal === 'true');
        var msg = (data && data.message) ? String(data.message) : '';
        var needsActivation = !useWeb3Forms && /activat/i.test(msg);
        return {
          ok: ok,
          status: res.status,
          message: msg,
          needsActivation: needsActivation
        };
      });
    }).catch(function (err) {
      if (timeoutId) clearTimeout(timeoutId);
      var timedOut = err && err.name === 'AbortError';
      return {
        ok: false,
        status: 0,
        message: timedOut
          ? 'Email server timed out. Please switch to Web3Forms key or try again.'
          : 'Network error while connecting to email service.',
        needsActivation: false
      };
    });
  }

  function sendToGmail(entry) {
    var payload = {
      name: entry.name,
      phone: entry.phone,
      email: entry.email,
      product: entry.product,
      message: entry.message || '(No additional details)',
      source_page: entry.page || window.location.pathname,
      _subject: 'New Inquiry: ' + entry.product + ' — ' + entry.name,
      _template: 'table',
      _captcha: 'false'
    };
    if (entry.email) payload._replyto = entry.email;

    var mailBody = 'Product / Service: ' + entry.product
      + '\nName: ' + entry.name
      + '\nPhone: ' + entry.phone
      + '\nEmail: ' + entry.email
      + '\nMessage: ' + (entry.message || '(No additional details)')
      + '\nSource Page: ' + (entry.page || window.location.pathname);

    return postToEmailService(payload).then(function (res) {
      res.mailtoUrl = buildMailtoUrl(payload._subject, mailBody);
      return res;
    });
  }

  function sendFeedbackEmail(entry) {
    var recMap = {
      yes: 'Yes, definitely!',
      maybe: 'Maybe',
      no: 'Not sure'
    };
    var productLabel = entry.productLabel || entry.product || 'General Service';
    var ratingNum = entry.rating || 0;
    var subject = 'New Customer Feedback (' + ratingNum + '/5 Stars) — ' + productLabel;
    var payload = {
      type: 'Customer Feedback',
      product: productLabel,
      rating: ratingNum + ' / 5 Stars',
      recommend: recMap[entry.recommend] || 'Not specified',
      feedback: entry.message || '(No feedback message)',
      date: entry.date || '',
      source_page: entry.sourcePage || window.location.pathname.split('/').pop() || 'feedback.html',
      _subject: subject,
      _template: 'table',
      _captcha: 'false'
    };
    if (entry.name) payload.name = entry.name;
    if (entry.email) {
      payload.email = entry.email;
      payload._replyto = entry.email;
    }

    var mailBody = 'Customer Feedback'
      + (entry.name ? '\nName: ' + entry.name : '')
      + (entry.email ? '\nEmail: ' + entry.email : '')
      + '\nProduct / Service: ' + productLabel
      + '\nRating: ' + ratingNum + ' / 5 Stars'
      + '\nRecommend: ' + (recMap[entry.recommend] || 'Not specified')
      + '\nFeedback: ' + (entry.message || '(No feedback message)');

    return postToEmailService(payload).then(function (res) {
      res.mailtoUrl = buildMailtoUrl(subject, mailBody);
      return res;
    });
  }

  function formatEmailErrorHtml(res) {
    var heading = res && res.needsActivation
      ? 'Email Activation Pending'
      : 'Email Could Not Be Sent';
    var detail = res && res.needsActivation
      ? 'Please open ' + TARGET_EMAIL + ' inbox and click "Activate Form" in the FormSubmit email once to enable automatic email delivery.'
      : escapeHtml((res && res.message) || 'Could not reach the email service right now.');
    var fallbackLink = (res && res.mailtoUrl)
      ? '<a href="' + escapeHtml(res.mailtoUrl) + '" style="display:inline-block;margin-top:10px;padding:7px 14px;border-radius:8px;background:rgba(214,179,106,0.18);border:1px solid #D6B36A;color:#EDD28E;font-size:0.82rem;font-weight:700;text-decoration:none;">Send via Email App &rarr;</a>'
      : '';
    return '<strong style="display:block;color:#fcd34d;margin-bottom:4px;">' + heading + '</strong>'
      + '<span style="display:block;color:#fde68a;font-size:0.83rem;line-height:1.45;">' + detail + '</span>'
      + fallbackLink;
  }

  function submitAndRecord(data) {
    var entry = {
      id: Date.now(),
      name: (data.name || '').trim(),
      phone: (data.phone || '').trim(),
      email: (data.email || '').trim(),
      product: (data.product || '').trim() || 'General Inquiry',
      message: (data.message || '').trim(),
      page: window.location.pathname.split('/').pop() || 'index.html',
      date: new Date().toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
      emailSent: false
    };

    saveInquiry(entry);
    if (typeof window.renderInquiriesSection === 'function') {
      window.renderInquiriesSection();
    }
    return sendToGmail(entry).then(function (res) {
      entry.emailSent = Boolean(res && res.ok);
      updateInquiryStatus(entry.id, entry.emailSent);
      if (typeof window.renderInquiriesSection === 'function') {
        window.renderInquiriesSection();
      }
      return { entry: entry, emailResult: res };
    });
  }

  function initInquiryModal() {
    var modal = document.getElementById('inquiry-modal');
    var form = document.getElementById('inquiryForm');
    var success = document.getElementById('inqSuccess');
    var closeBtn = document.getElementById('inqClose');
    if (!modal) return;

    function openModal() {
      if (form && success && form.style.display === 'none') {
        form.reset();
        form.style.display = 'flex';
        success.style.display = 'none';
      }
      modal.style.display = 'flex';
      requestAnimationFrame(function () {
        modal.classList.add('inq-open');
      });
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      modal.classList.remove('inq-open');
      setTimeout(function () { modal.style.display = 'none'; }, 300);
      document.body.style.overflow = '';
    }

    document.querySelectorAll('.inq-open-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openModal();
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (success) {
      var successCloseBtn = success.querySelector('button');
      if (successCloseBtn) successCloseBtn.addEventListener('click', closeModal);
    }
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('inq-open')) closeModal();
    });

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = document.getElementById('inqName').value.trim();
        var phone = document.getElementById('inqPhone').value.trim();
        var email = document.getElementById('inqEmail').value.trim();
        var serviceEl = document.getElementById('inqService');
        var service = serviceEl ? serviceEl.value.trim() : '';
        var msgEl = document.getElementById('inqMsg');
        var message = msgEl ? msgEl.value.trim() : '';

        if (!name || !phone || !email) {
          alert('Please fill in Name, Phone and Email fields.');
          return;
        }

        var oldErr = form.querySelector('.inq-email-error');
        if (oldErr) oldErr.remove();

        var submitBtn = form.querySelector('button[type="submit"]');
        var origHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Sending Enquiry...';
        }

        submitAndRecord({
          name: name,
          phone: phone,
          email: email,
          product: service || 'General Inquiry',
          message: message
        }).then(function (result) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origHtml;
          }
          var errBox = form.querySelector('.inq-email-error');
          if (result && result.emailResult && result.emailResult.ok) {
            if (errBox) errBox.remove();
            form.style.display = 'none';
            if (success) success.style.display = 'flex';
          } else {
            if (!errBox) {
              errBox = document.createElement('div');
              errBox.className = 'inq-email-error';
              errBox.style.cssText = 'margin-top:8px;padding:12px 14px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.45);text-align:left;';
              form.appendChild(errBox);
            }
            errBox.innerHTML = formatEmailErrorHtml(result && result.emailResult);
          }
        });
      });
    }
  }

  function initHomeInquiryTracker() {
    var grid = document.getElementById('inq-cards-grid');
    if (!grid) return;

    var filterSelect = document.getElementById('inqFilterProduct');
    var totalEl = document.getElementById('inq-total-count');
    var filteredEl = document.getElementById('inq-filtered-count');
    var filteredLabelEl = document.getElementById('inq-filtered-label');
    var breakdownEl = document.getElementById('inq-product-breakdown');
    var emptyEl = document.getElementById('inq-empty-state');
    var emptyTitleEl = document.getElementById('inq-empty-title');

    var ACCENT_COLORS = ['#D6B36A', '#60A5FA', '#34D399', '#F472B6', '#A78BFA', '#FB923C'];

    function render() {
      var all = getInquiries();
      var selected = filterSelect ? filterSelect.value : 'ALL';

      // Build product counts map
      var counts = {};
      all.forEach(function (item) {
        var prod = item.product || 'General Inquiry';
        counts[prod] = (counts[prod] || 0) + 1;
      });

      // Ensure any custom/quote product appears in the filter dropdown dynamically
      if (filterSelect) {
        var existingOpts = {};
        for (var i = 0; i < filterSelect.options.length; i++) {
          existingOpts[filterSelect.options[i].value] = true;
        }
        Object.keys(counts).forEach(function (prod) {
          if (!existingOpts[prod]) {
            var opt = document.createElement('option');
            opt.value = prod;
            opt.textContent = prod;
            filterSelect.appendChild(opt);
          }
        });
      }

      var filtered = selected === 'ALL'
        ? all
        : all.filter(function (item) { return (item.product || 'General Inquiry') === selected; });

      if (totalEl) totalEl.textContent = all.length;
      if (filteredEl) filteredEl.textContent = filtered.length;
      if (filteredLabelEl) {
        filteredLabelEl.textContent = selected === 'ALL'
          ? 'All Products Inquiries'
          : selected + ' Inquiries';
      }

      // Render clickable per-product breakdown chips
      if (breakdownEl) {
        var prodKeys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        if (!prodKeys.length) {
          breakdownEl.style.display = 'none';
          breakdownEl.innerHTML = '';
        } else {
          breakdownEl.style.display = 'flex';
          var allActive = selected === 'ALL';
          var chipsHtml = '<button type="button" data-filter="ALL" style="cursor:pointer;padding:7px 14px;border-radius:999px;font-size:0.8rem;font-weight:700;border:1px solid '
            + (allActive ? '#D6B36A' : 'rgba(214,179,106,0.28)') + ';background:'
            + (allActive ? 'rgba(214,179,106,0.22)' : 'rgba(255,255,255,0.04)') + ';color:'
            + (allActive ? '#EDD28E' : '#C8D0E0') + ';">All (' + all.length + ')</button>';

          prodKeys.forEach(function (prod) {
            var active = selected === prod;
            chipsHtml += '<button type="button" data-filter="' + escapeHtml(prod) + '" style="cursor:pointer;padding:7px 14px;border-radius:999px;font-size:0.8rem;font-weight:600;border:1px solid '
              + (active ? '#D6B36A' : 'rgba(214,179,106,0.22)') + ';background:'
              + (active ? 'rgba(214,179,106,0.22)' : 'rgba(255,255,255,0.03)') + ';color:'
              + (active ? '#EDD28E' : '#C8D0E0') + ';">'
              + escapeHtml(prod) + ' <span style="color:#D6B36A;font-weight:800;margin-left:4px;">(' + counts[prod] + ')</span></button>';
          });
          breakdownEl.innerHTML = chipsHtml;

          breakdownEl.querySelectorAll('button[data-filter]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              if (filterSelect) {
                filterSelect.value = btn.getAttribute('data-filter');
                render();
              }
            });
          });
        }
      }

      if (!filtered.length) {
        grid.style.display = 'none';
        grid.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'block';
        if (emptyTitleEl) {
          emptyTitleEl.textContent = selected === 'ALL'
            ? 'No Inquiries Yet'
            : 'No Inquiries for "' + selected + '" Yet';
        }
        return;
      }

      if (emptyEl) emptyEl.style.display = 'none';
      grid.style.display = 'grid';

      grid.innerHTML = filtered.map(function (item, idx) {
        var col = ACCENT_COLORS[idx % ACCENT_COLORS.length];
        var prodLabel = item.product || 'General Inquiry';
        var initial = prodLabel.trim().charAt(0).toUpperCase();
        var msgText = item.message || 'Requested quotation and consultation.';
        if (msgText.length > 170) msgText = msgText.substring(0, 167) + '...';

        return '<div class="inq-tracker-card" style="background:rgba(255,255,255,0.035);border:1px solid rgba(214,179,106,0.2);border-radius:16px;padding:24px 22px;position:relative;overflow:hidden;transition:transform 0.25s,border-color 0.25s,box-shadow 0.25s;" onmouseover="this.style.borderColor=\'rgba(214,179,106,0.55)\';this.style.transform=\'translateY(-4px)\';this.style.boxShadow=\'0 14px 36px rgba(0,0,0,0.38)\'" onmouseout="this.style.borderColor=\'rgba(214,179,106,0.2)\';this.style.transform=\'\';this.style.boxShadow=\'\'">'
          + '<div style="position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,transparent,' + col + ',transparent);"></div>'
          + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">'
          +   '<div style="width:42px;height:42px;border-radius:50%;background:' + col + '22;border:1.5px solid ' + col + ';display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1rem;color:' + col + ';flex-shrink:0;">' + escapeHtml(initial) + '</div>'
          +   '<div style="min-width:0;flex:1;">'
          +     '<div style="color:#fff;font-weight:700;font-size:0.98rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escapeHtml(prodLabel) + '</div>'
          +     '<div style="color:rgba(200,210,230,0.5);font-size:0.76rem;margin-top:2px;">' + escapeHtml(item.date || '') + '</div>'
          +   '</div>'
          + (item.emailSent
              ? '<span style="background:rgba(34,197,94,0.14);border:1px solid rgba(34,197,94,0.35);color:#4ade80;font-size:0.7rem;font-weight:700;padding:3px 9px;border-radius:999px;white-space:nowrap;">Sent &#10003;</span>'
              : '')
          + '</div>'
          + '<p style="color:rgba(200,215,235,0.82);font-size:0.88rem;line-height:1.6;margin:0;">&ldquo;' + escapeHtml(msgText) + '&rdquo;</p>'
          + '</div>';
      }).join('');
    }

    if (filterSelect) {
      filterSelect.addEventListener('change', render);
    }
    window.renderInquiriesSection = render;
    window.addEventListener('storage', render);
    render();
  }

  window.PatelInquiries = {
    submit: submitAndRecord,
    sendFeedback: sendFeedbackEmail,
    formatErrorHtml: formatEmailErrorHtml,
    getAll: getInquiries,
    render: function () {
      if (typeof window.renderInquiriesSection === 'function') window.renderInquiriesSection();
    }
  };

  function boot() {
    initInquiryModal();
    initHomeInquiryTracker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
