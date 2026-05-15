(function () {
  const PHONE_DISPLAY = "+7 (926) 982-41-98";
  const PHONE_HREF = "tel:+79269824198";
  const PHONE_REGEXP = /^\+7\d{10}$/;

  const body = document.body;
  const modal = document.querySelector("[data-modal]");
  const modalDialog = modal?.querySelector(".modal__dialog");
  const modalFormView = modal?.querySelector("[data-modal-form-view]");
  const modalSuccessView = modal?.querySelector("[data-modal-success-view]");
  const menuToggle = document.querySelector("[data-menu-toggle]");
  const mobileMenu = document.querySelector("[data-mobile-menu]");
  const reviewRoot = document.querySelector("[data-reviews]");
  let previousActiveElement = null;

  function stripTags(value) {
    return String(value || "").replace(/<[^>]*>/g, "").trim();
  }

  function getDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function normalizePhone(value) {
    let digits = getDigits(value);

    if (digits.startsWith("8")) {
      digits = `7${digits.slice(1)}`;
    }

    if (digits.startsWith("9")) {
      digits = `7${digits}`;
    }

    if (digits.startsWith("77") && digits.length > 11) {
      digits = digits.slice(1);
    }

    return digits.length === 11 && digits.startsWith("7") ? `+${digits}` : "";
  }

  function formatPhone(value) {
    let digits = getDigits(value);

    if (digits.startsWith("8")) {
      digits = `7${digits.slice(1)}`;
    }

    if (digits.startsWith("9")) {
      digits = `7${digits}`;
    }

    digits = digits.slice(0, 11);

    const normalized = digits.startsWith("7") ? digits.slice(1) : digits;
    const p1 = normalized.slice(0, 3);
    const p2 = normalized.slice(3, 6);
    const p3 = normalized.slice(6, 8);
    const p4 = normalized.slice(8, 10);

    let result = "+7";
    if (p1) result += ` (${p1}`;
    if (p1.length === 3) result += ")";
    if (p2) result += ` ${p2}`;
    if (p3) result += `-${p3}`;
    if (p4) result += `-${p4}`;
    return result;
  }

  function setFieldError(form, name, message) {
    const errorNode = form.querySelector(`[data-error-for="${name}"]`);
    const field = form.elements[name];
    const wrapper = field?.closest?.(".form-field");

    if (errorNode) {
      errorNode.textContent = message || "";
    }

    if (field) {
      field.setAttribute("aria-invalid", message ? "true" : "false");
    }

    if (wrapper) {
      wrapper.classList.toggle("is-invalid", Boolean(message));
    }
  }

  function clearFormErrors(form) {
    ["name", "phone", "consent"].forEach((name) => setFieldError(form, name, ""));
    const status = form.querySelector("[data-form-status]");
    if (status) {
      status.textContent = "";
      status.className = "form-status";
    }
  }

  function validateForm(form) {
    clearFormErrors(form);

    const name = stripTags(form.elements.name?.value);
    const phone = normalizePhone(form.elements.phone?.value);
    const consent = Boolean(form.elements.consent?.checked);
    let firstInvalid = null;

    if (name.length < 2) {
      setFieldError(form, "name", "Напишите имя минимум из 2 символов.");
      firstInvalid = firstInvalid || form.elements.name;
    }

    if (!PHONE_REGEXP.test(phone)) {
      setFieldError(form, "phone", "Введите российский номер в формате +7 (___) ___-__-__.");
      firstInvalid = firstInvalid || form.elements.phone;
    }

    if (!consent) {
      setFieldError(form, "consent", "Нужно согласие на обработку персональных данных.");
      firstInvalid = firstInvalid || form.elements.consent;
    }

    return { isValid: !firstInvalid, firstInvalid, normalizedPhone: phone, name };
  }

  function setFormLoading(form, isLoading) {
    const submit = form.querySelector("[data-submit]");
    if (!submit) return;
    submit.disabled = isLoading;
    submit.classList.toggle("is-loading", isLoading);
  }

  function showFormStatus(form, type, text, withPhoneLink) {
    const status = form.querySelector("[data-form-status]");
    if (!status) return;

    status.className = `form-status is-${type}`;

    if (withPhoneLink) {
      status.innerHTML = "";
      const message = document.createTextNode(`${text} `);
      const link = document.createElement("a");
      link.href = PHONE_HREF;
      link.textContent = `Позвонить: ${PHONE_DISPLAY}`;
      status.append(message, link);
      return;
    }

    status.textContent = text;
  }

  async function submitLeadForm(form) {
    const validation = validateForm(form);

    if (!validation.isValid) {
      validation.firstInvalid?.focus();
      return;
    }

    const payload = {
      name: validation.name,
      phone: validation.normalizedPhone,
      service: stripTags(form.elements.service?.value),
      comment: stripTags(form.elements.comment?.value),
      source: stripTags(form.elements.source?.value || "Lead form"),
      consent: Boolean(form.elements.consent?.checked),
      website: stripTags(form.elements.website?.value)
    };

    setFormLoading(form, true);
    showFormStatus(form, "info", "Отправляем заявку...", false);

    try {
      const response = await fetch("api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({ ok: false }));

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Lead request failed");
      }

      if (modal && form.closest("[data-modal]")) {
        modalFormView.hidden = true;
        modalSuccessView.hidden = false;
        modalSuccessView.querySelector("[data-modal-close]")?.focus();
      } else {
        form.reset();
        showFormStatus(form, "success", "Спасибо, перезвоним в течение 15 минут.", false);
      }
    } catch (error) {
      showFormStatus(
        form,
        "error",
        "Не удалось отправить заявку. Можно связаться напрямую.",
        true
      );
    } finally {
      setFormLoading(form, false);
    }
  }

  function resetModalForm() {
    const form = modal?.querySelector("[data-lead-form]");
    if (!form) return;

    form.reset();
    clearFormErrors(form);
    modalFormView.hidden = false;
    modalSuccessView.hidden = true;
  }

  function setSelectValue(select, value) {
    if (!select || !value) return;

    const option = Array.from(select.options).find((item) => item.value === value || item.text === value);
    if (option) {
      select.value = option.value;
    }
  }

  function openModal(trigger) {
    if (!modal || !modalDialog) return;

    previousActiveElement = document.activeElement;
    resetModalForm();

    const service = trigger?.dataset.service || "";
    const source = trigger?.dataset.source || "Modal CTA";
    const sourceField = modal.querySelector("[data-source-field]");
    const serviceSelect = modal.querySelector("[data-service-select]");

    if (sourceField) sourceField.value = source;
    setSelectValue(serviceSelect, service);

    modal.hidden = false;
    body.classList.add("is-locked");
    window.setTimeout(() => {
      modalDialog.focus();
      modal.querySelector("input[name='name']")?.focus();
    }, 30);
  }

  function closeModal() {
    if (!modal) return;

    modal.hidden = true;
    body.classList.remove("is-locked");
    previousActiveElement?.focus?.();
  }

  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.offsetParent !== null || element === document.activeElement);
  }

  function trapFocus(event) {
    if (modal?.hidden || event.key !== "Tab") return;

    const focusable = getFocusableElements(modal);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function setupLeadForms() {
    document.querySelectorAll("[data-lead-form]").forEach((form) => {
      const phoneInput = form.elements.phone;

      phoneInput?.addEventListener("input", () => {
        phoneInput.value = formatPhone(phoneInput.value);
        setFieldError(form, "phone", "");
      });

      form.elements.name?.addEventListener("blur", () => {
        if (stripTags(form.elements.name.value).length < 2) {
          setFieldError(form, "name", "Напишите имя минимум из 2 символов.");
        } else {
          setFieldError(form, "name", "");
        }
      });

      phoneInput?.addEventListener("blur", () => {
        if (!PHONE_REGEXP.test(normalizePhone(phoneInput.value))) {
          setFieldError(form, "phone", "Введите российский номер в формате +7 (___) ___-__-__.");
        } else {
          setFieldError(form, "phone", "");
        }
      });

      form.elements.consent?.addEventListener("change", () => {
        setFieldError(form, "consent", form.elements.consent.checked ? "" : "Нужно согласие на обработку персональных данных.");
      });

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        submitLeadForm(form);
      });
    });
  }

  function setupModal() {
    document.querySelectorAll("[data-open-lead]").forEach((trigger) => {
      trigger.addEventListener("click", () => openModal(trigger));
    });

    modal?.querySelectorAll("[data-modal-close]").forEach((button) => {
      button.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal?.hidden) {
        closeModal();
      }
      trapFocus(event);
    });
  }

  function setupMobileMenu() {
    if (!menuToggle || !mobileMenu) return;

    function closeMenu() {
      mobileMenu.hidden = true;
      menuToggle.setAttribute("aria-expanded", "false");
    }

    menuToggle.addEventListener("click", () => {
      const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
      mobileMenu.hidden = isOpen;
      menuToggle.setAttribute("aria-expanded", String(!isOpen));
    });

    mobileMenu.querySelectorAll("a, button").forEach((item) => {
      item.addEventListener("click", closeMenu);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth >= 1024) closeMenu();
    });
  }

  function setupFaq() {
    document.querySelectorAll(".faq-item").forEach((item) => {
      const button = item.querySelector(".faq-item__question");
      if (!button) return;

      button.addEventListener("click", () => {
        const isOpen = item.classList.toggle("is-open");
        button.setAttribute("aria-expanded", String(isOpen));
      });
    });
  }

  function setupReviews() {
    if (!reviewRoot) return;

    const track = reviewRoot.querySelector("[data-reviews-track]");
    const slides = Array.from(reviewRoot.querySelectorAll("[data-review-slide]"));
    const prev = reviewRoot.querySelector("[data-reviews-prev]");
    const next = reviewRoot.querySelector("[data-reviews-next]");
    const dots = reviewRoot.querySelector("[data-reviews-dots]");
    let index = 0;

    function renderDots() {
      if (!dots) return;

      dots.innerHTML = "";
      slides.forEach((_, slideIndex) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", `Показать отзыв ${slideIndex + 1}`);
        dot.addEventListener("click", () => goTo(slideIndex));
        dots.append(dot);
      });
    }

    function update() {
      track?.style.setProperty("--review-index", index);
      dots?.querySelectorAll("button").forEach((dot, dotIndex) => {
        dot.setAttribute("aria-current", String(dotIndex === index));
      });
    }

    function goTo(nextIndex) {
      index = (nextIndex + slides.length) % slides.length;
      update();
    }

    renderDots();
    update();
    prev?.addEventListener("click", () => goTo(index - 1));
    next?.addEventListener("click", () => goTo(index + 1));
  }

  function setupReveal() {
    const items = document.querySelectorAll(".reveal");

    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14 }
    );

    items.forEach((item) => observer.observe(item));
  }

  setupLeadForms();
  setupModal();
  setupMobileMenu();
  setupFaq();
  setupReviews();
  setupReveal();
})();
