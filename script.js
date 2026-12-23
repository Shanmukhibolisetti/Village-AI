// ==================== Navbar shadow on scroll ====================
const navbar = document.getElementById("navbar");
const navLinks = document.getElementById("navLinks");
const hamburger = document.getElementById("hamburger");

window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 20);
}, { passive: true });

// ==================== Mobile Menu (works on every page) ====================
function setMenu(open) {
    navLinks.classList.toggle("open", open);
    hamburger.setAttribute("aria-expanded", open ? "true" : "false");
    hamburger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

hamburger.addEventListener("click", (e) => {
    e.stopPropagation();
    setMenu(!navLinks.classList.contains("open"));
});

// Close menu when a menu item is tapped
navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => setMenu(false));
});

// Close menu when tapping anywhere outside the navbar, or pressing Escape
["click", "touchstart"].forEach(evt => {
    document.addEventListener(evt, (e) => {
        if (navLinks.classList.contains("open") && !navbar.contains(e.target)) setMenu(false);
    }, { passive: true });
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMenu(false);
});
// =====================================================


// Scroll reveal: replays every time an element enters the screen
const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
        e.target.classList.toggle('visible', e.isIntersecting);
    });
}, { threshold: 0.1 });

document.querySelectorAll('.reveal').forEach(el => observer.observe(el));


// Contact Form (only on contact.html)
const form = document.getElementById("contactForm");
if (form) {
    const formSuccess = document.getElementById("formSuccess");
    const formError = document.getElementById("formError");
    const submitBtn = document.getElementById("fsubmit");

    // Every field is mandatory. The server (api/contact.js) checks the same rules again.
    const digits = (v) => v.replace(/\D/g, "");
    const fields = {
        name: { id: "fname", ok: v => v.length > 0 },
        phone: { id: "fphone", ok: v => digits(v).length >= 10 && digits(v).length <= 15 },
        school: { id: "fschool", ok: v => v.length > 0 },
        role: { id: "frole", ok: v => v.length > 0 },
        message: { id: "fmessage", ok: v => v.length > 0 }
    };
    const check = (f) => {
        const el = document.getElementById(f.id);
        const good = f.ok(el.value.trim());
        el.setAttribute("aria-invalid", good ? "false" : "true");
        document.getElementById(f.id + "Err").hidden = good;
        return good;
    };
    // Once a field is marked, clear the mark as soon as it is filled correctly
    Object.values(fields).forEach(f => {
        const el = document.getElementById(f.id);
        el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") check(f); });
    });

    form.addEventListener("submit", async function (e) {
        e.preventDefault();
        formError.hidden = true;

        const wrong = Object.values(fields).filter(f => !check(f));
        if (wrong.length) {
            formError.textContent = "Please fill in all the fields marked in red.";
            formError.hidden = false;
            document.getElementById(wrong[0].id).focus();
            return;
        }

        const data = {};
        for (const key in fields) data[key] = document.getElementById(fields[key].id).value.trim();

        submitBtn.disabled = true;
        submitBtn.textContent = "Sending…";

        try {
            const response = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });
            const result = await response.json();
            if (!result.success) throw new Error("Send failed");

            form.style.display = "none";
            formSuccess.classList.add("show");
        } catch (err) {
            console.error(err);
            formError.textContent = "Your message could not be sent. Please try again in a moment.";
            formError.hidden = false;
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Send Message →";
        }
    });
}
