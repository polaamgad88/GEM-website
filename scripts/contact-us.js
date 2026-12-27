const form = $("#contactForm"),
  submit = $("#submitBtn"),
  response = $("#formResponse");
function destination() {
  const enabled = $("#enquiryType").value === "Export";
  $("#countryRow").hidden = !enabled;
  $("#country").required = enabled;
  if (!enabled) $("#country").value = "";
}
$("#enquiryType").onchange = destination;
destination();
form.onsubmit = async (event) => {
  event.preventDefault();
  if (submit.disabled || !form.reportValidity()) return;
  const body = new FormData();
  for (const [key, id] of Object.entries({
    email: "userEmail",
    content: "userMessage",
    sender: "userName",
    number: "userPhone",
    enquiryType: "enquiryType",
    country: "country",
  })) {
    const el = document.getElementById(id);
    if (el.required && !el.value.trim()) {
      response.textContent = "Complete each required field.";
      el.focus();
      return;
    }
    if (key !== "country" || el.required) body.append(key, el.value.trim());
  }
  submit.disabled = true;
  response.textContent = "Sending…";
  try {
    await C.request("/contact-us/form", { body });
    response.textContent = "Thank you. Your message was submitted.";
    form.reset();
    destination();
  } catch {
    response.textContent = "We could not confirm delivery. Please contact GEM by email or try again.";
  } finally {
    submit.disabled = false;
  }
};
submit.disabled = false;
