const state = {
  user: null,
  profile: null,
  school: null,
  surveys: [],
  charts: {},
  filters: { startDate: "", endDate: "", locationType: "", shift: "", occupancy: "" },
};

const el = {
  authScreen: document.getElementById("authScreen"),
  appContent: document.getElementById("appContent"),
  toast: document.getElementById("toast"),
  schoolName: document.getElementById("schoolName"),
  miniDatasetInfo: document.getElementById("miniDatasetInfo"),
  datasetInfo: document.getElementById("datasetInfo"),
  viewTitle: document.getElementById("viewTitle"),
  viewSubtitle: document.getElementById("viewSubtitle"),
  recordsTableBody: document.getElementById("recordsTableBody"),
  insightsList: document.getElementById("insightsList"),
  reportsInsightsList: document.getElementById("reportsInsightsList"),
  reportSummary: document.getElementById("reportSummary"),
  profileSchoolInput: document.getElementById("profileSchoolInput"),
  profileLevelInput: document.getElementById("profileLevelInput"),
  profileCityInput: document.getElementById("profileCityInput"),
  profileEmailInput: document.getElementById("profileEmailInput"),
  backToDashboardBtn: document.getElementById("backToDashboardBtn"),
  filterStartDate: document.getElementById("filterStartDate"),
  filterEndDate: document.getElementById("filterEndDate"),
  filterLocationType: document.getElementById("filterLocationType"),
  filterShift: document.getElementById("filterShift"),
  filterOccupancy: document.getElementById("filterOccupancy"),
  locationType: document.getElementById("locationType"),
  locationDetailWrap: document.getElementById("locationDetailWrap"),
  locationDetail: document.getElementById("locationDetail"),
  equipmentOtherToggle: document.getElementById("equipmentOtherToggle"),
  equipmentOtherWrap: document.getElementById("equipmentOtherWrap"),
  equipmentOtherText: document.getElementById("equipmentOtherText"),
  surveyDate: document.getElementById("surveyDate"),
  surveyTime: document.getElementById("surveyTime"),
  totalLights: document.getElementById("totalLights"),
  lightsOn: document.getElementById("lightsOn"),
  liveValidationBox: document.getElementById("liveValidationBox"),
};

const viewMeta = {
  dashboard: { title: "Inicio", subtitle: "Carga, visualización y análisis de registros escolares." },
  survey: { title: "Nuevo relevamiento", subtitle: "Formulario simple e intuitivo para registrar datos reales." },
  records: { title: "Datos registrados", subtitle: "Tabla operativa con filtros, exportación y eliminación." },
  reports: { title: "Resultados", subtitle: "Indicadores básicos, gráficos y síntesis del relevamiento." },
  settings: { title: "Configuración", subtitle: "Datos institucionales y seguridad de la cuenta." },
};

let supabaseClient = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.remove("hidden");
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => el.toast.classList.add("hidden"), 3200);
}

function setButtonBusy(btn, busy, labelBusy, labelIdle) {
  if (!btn) return;
  btn.disabled = busy;
  btn.textContent = busy ? labelBusy : labelIdle;
}

function number(value, digits = 0) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Number(value || 0));
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString("es-AR");
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function initSupabase() {
  try {
    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
      showToast("Configurá Supabase en supabase.js antes de usar la app.");
      return false;
    }
    supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    return true;
  } catch (error) {
    console.error(error);
    showToast("No se pudo inicializar Supabase.");
    return false;
  }
}

function setActiveView(viewName) {
  document.querySelectorAll(".nav-link").forEach(btn => btn.classList.toggle("active", btn.dataset.view === viewName));
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  document.getElementById(`${viewName}View`)?.classList.remove("hidden");
  el.viewTitle.textContent = viewMeta[viewName].title;
  el.viewSubtitle.textContent = viewMeta[viewName].subtitle;
  el.backToDashboardBtn.classList.toggle("hidden", viewName === "dashboard");
}

function destroyCharts() {
  Object.values(state.charts).forEach(chart => chart.destroy());
  state.charts = {};
}

function countBy(rows, getter) {
  return rows.reduce((acc, row) => {
    const value = getter(row) || "Sin dato";
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function getTopLabel(counts) {
  const entries = Object.entries(counts);
  if (!entries.length) return "—";
  return entries.sort((a, b) => b[1] - a[1])[0][0];
}

function buildChart(canvasId, label, counts) {
  const node = document.getElementById(canvasId);
  if (!node) return;
  state.charts[canvasId] = new Chart(node, {
    type: "bar",
    data: { labels: Object.keys(counts), datasets: [{ label, data: Object.values(counts), borderWidth: 1, borderRadius: 8 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#66756b" }, grid: { color: "rgba(28,43,34,0.05)" } },
        y: { beginAtZero: true, ticks: { color: "#66756b", precision: 0 }, grid: { color: "rgba(28,43,34,0.05)" } },
      },
    },
  });
}

function parseEquipment(row) {
  const base = Array.isArray(row.equipment_in_use) ? row.equipment_in_use.filter(Boolean) : [];
  const hasOtros = base.includes("Otros");
  if (hasOtros && row.equipment_other_text) {
    return base.map(item => item === "Otros" ? `Otros: ${row.equipment_other_text}` : item);
  }
  if (!hasOtros && row.equipment_other_text) {
    return [...base, `Otros: ${row.equipment_other_text}`];
  }
  return base;
}

function lightRate(row) {
  if (!Number(row.total_lights)) return 0;
  return Math.round((Number(row.lights_on || 0) / Number(row.total_lights || 1)) * 100);
}

function getFilteredSurveys() {
  return state.surveys.filter(row => {
    if (state.filters.startDate && row.survey_date < state.filters.startDate) return false;
    if (state.filters.endDate && row.survey_date > state.filters.endDate) return false;
    if (state.filters.locationType && row.location_type !== state.filters.locationType) return false;
    if (state.filters.shift && row.shift !== state.filters.shift) return false;
    if (state.filters.occupancy === "con_personas" && !row.people_present) return false;
    if (state.filters.occupancy === "sin_personas" && row.people_present) return false;
    return true;
  });
}

function populateFilterOptions() {
  const locationTypes = [...new Set(state.surveys.map(r => r.location_type).filter(Boolean))].sort();
  const shifts = [...new Set(state.surveys.map(r => r.shift).filter(Boolean))].sort();
  el.filterLocationType.innerHTML = `<option value="">Todas</option>` + locationTypes.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  el.filterShift.innerHTML = `<option value="">Todos</option>` + shifts.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  el.filterLocationType.value = state.filters.locationType;
  el.filterShift.value = state.filters.shift;
  el.filterOccupancy.value = state.filters.occupancy;
}

function renderCharts() {
  destroyCharts();
  const rows = getFilteredSurveys();
  buildChart("locationChart", "Ubicaciones", countBy(rows, row => row.location_type));
  buildChart("shiftChart", "Turnos", countBy(rows, row => row.shift));
  buildChart("naturalLightChart", "Luz natural", countBy(rows, row => row.natural_light));
  buildChart("occupancyChart", "Ocupación", countBy(rows, row => row.people_present ? "Sí hay personas" : "No hay personas"));
}

function renderKpisAndInsights() {
  const rows = getFilteredSurveys();
  const surveyCount = rows.length;
  const totalLights = rows.reduce((sum, row) => sum + Number(row.total_lights || 0), 0);
  const lightsOn = rows.reduce((sum, row) => sum + Number(row.lights_on || 0), 0);
  const lightsOnRate = totalLights ? Math.round((lightsOn / totalLights) * 100) : 0;
  const wasteSpaces = rows.filter(row => !row.people_present && Number(row.lights_on) > 0).length;
  const equipmentInUse = rows.reduce((sum, row) => sum + parseEquipment(row).length, 0);
  const naturalLightSufficient = rows.filter(row => row.natural_light === "Suficiente").length;
  const topShift = getTopLabel(countBy(rows, row => row.shift));
  const topLocation = getTopLabel(countBy(rows, row => row.location_type));
  const sufficientWithLights = rows.filter(row => row.natural_light === "Suficiente" && Number(row.lights_on) > 0).length;
  const emptyWithEquipment = rows.filter(row => !row.people_present && parseEquipment(row).length > 0).length;

  document.getElementById("kpiSurveys").textContent = number(surveyCount);
  document.getElementById("kpiLights").textContent = number(totalLights);
  document.getElementById("kpiLightsOnRate").textContent = `${number(lightsOnRate)}%`;
  document.getElementById("kpiWasteSpaces").textContent = number(wasteSpaces);
  document.getElementById("kpiEquipmentInUse").textContent = number(equipmentInUse);
  document.getElementById("kpiNaturalLight").textContent = number(naturalLightSufficient);
  document.getElementById("kpiTopShift").textContent = topShift;
  document.getElementById("kpiTopLocation").textContent = topLocation;

  el.miniDatasetInfo.textContent = number(surveyCount);
  el.datasetInfo.textContent = `${number(surveyCount)} visibles / ${number(state.surveys.length)} totales`;

  const observationsWithText = rows.filter(r => r.observations && r.observations.trim()).length;
  const suggestionsWithText = rows.filter(r => r.suggested_improvements && r.suggested_improvements.trim()).length;
  const avgLightsPerSurvey = surveyCount ? totalLights / surveyCount : 0;
  const avgLightsOnPerSurvey = surveyCount ? lightsOn / surveyCount : 0;
  const detailCounts = countBy(rows.filter(r => r.location_detail), row => row.location_detail);
  const topDetail = getTopLabel(detailCounts);

  const messages = surveyCount ? [
    `Se registraron ${number(surveyCount)} relevamientos con ${number(totalLights)} luces observadas en total.`,
    `El porcentaje agregado de luces encendidas es ${number(lightsOnRate)}%.`,
    `Hay ${number(wasteSpaces)} espacios sin personas pero con luces encendidas: eso no es hábito, es fuga operativa.`,
    `Se detectaron ${number(equipmentInUse)} equipos eléctricos en uso entre todos los registros filtrados.`,
    `${number(naturalLightSufficient)} relevamientos reportan luz natural suficiente.`,
    `La ubicación más observada es ${topLocation} y el turno con más actividad de carga es ${topShift}.`,
    `En promedio se relevaron ${number(avgLightsPerSurvey, 1)} luces por espacio y ${number(avgLightsOnPerSurvey, 1)} encendidas.`,
    sufficientWithLights ? `Hay ${number(sufficientWithLights)} espacios con luz natural suficiente y luces encendidas. Ahí hay una oportunidad clara de mejora.` : `No se detectaron casos con luz natural suficiente y luces encendidas dentro del filtro actual.`,
    emptyWithEquipment ? `Existen ${number(emptyWithEquipment)} espacios sin personas pero con equipos eléctricos en uso.` : `No se detectaron espacios vacíos con equipos eléctricos encendidos en el filtro actual.`,
    observationsWithText ? `${number(observationsWithText)} registros incluyen observaciones cualitativas.` : `Todavía no hay observaciones cualitativas cargadas.`,
    suggestionsWithText ? `${number(suggestionsWithText)} registros ya incorporan propuestas de mejora.` : `Todavía no se están documentando mejoras sugeridas. Eso te deja sin plan de acción.`,
    topDetail !== "—" ? `El detalle de ubicación más repetido es ${topDetail}.` : `No hay suficientes detalles de ubicación para un análisis más fino.`,
  ] : ["No hay datos todavía. Sin relevamiento no hay diagnóstico; sólo opinión con uniforme."];

  el.insightsList.innerHTML = messages.map(msg => `<li>${escapeHtml(msg)}</li>`).join("");
  el.reportsInsightsList.innerHTML = messages.map(msg => `<div class="report-block">${escapeHtml(msg)}</div>`).join("");
  el.reportSummary.innerHTML = `
    <div class="report-block"><strong>Base:</strong> ${number(surveyCount)} registros bajo filtros activos.</div>
    <div class="report-block"><strong>Iluminación:</strong> ${number(lightsOn)} luces encendidas sobre ${number(totalLights)} relevadas (${number(lightsOnRate)}%).</div>
    <div class="report-block"><strong>Consumo innecesario:</strong> ${number(wasteSpaces)} espacios vacíos con luces encendidas.</div>
    <div class="report-block"><strong>Equipamiento:</strong> ${number(equipmentInUse)} equipos eléctricos en uso reportados.</div>
    <div class="report-block"><strong>Contexto ambiental:</strong> ${number(naturalLightSufficient)} registros con luz natural suficiente.</div>
  `;
}

function renderRecordsTable() {
  const rows = [...getFilteredSurveys()].sort((a, b) => {
    const aKey = `${a.survey_date} ${a.survey_time}`;
    const bKey = `${b.survey_date} ${b.survey_time}`;
    return aKey < bKey ? 1 : -1;
  });

  if (!rows.length) {
    el.recordsTableBody.innerHTML = `<tr><td colspan="14" class="empty-state">Todavía no hay registros cargados para los filtros activos.</td></tr>`;
    return;
  }

  el.recordsTableBody.innerHTML = rows.map(row => {
    const equipment = parseEquipment(row).join(", ") || "—";
    const canDelete = ["admin", "carga"].includes(state.profile?.role);
    return `
      <tr>
        <td>${formatDate(row.survey_date)}</td>
        <td>${escapeHtml(String(row.survey_time || "").slice(0, 5) || "—")}</td>
        <td>${escapeHtml(row.shift)}</td>
        <td>${escapeHtml(row.location_type)}</td>
        <td>${escapeHtml(row.location_detail || "—")}</td>
        <td>${number(row.total_lights)}</td>
        <td>${number(row.lights_on)}</td>
        <td>${number(lightRate(row))}%</td>
        <td>${escapeHtml(equipment)}</td>
        <td>${row.people_present ? "Sí" : "No"}</td>
        <td>${escapeHtml(row.natural_light)}</td>
        <td>${escapeHtml(row.observations || "—")}</td>
        <td>${escapeHtml(row.suggested_improvements || "—")}</td>
        <td>${canDelete ? `<button class="action-btn delete" data-id="${row.id}">Eliminar</button>` : "—"}</td>
      </tr>
    `;
  }).join("");
}

function renderProfileForm() {
  const school = state.school || {};
  el.schoolName.textContent = school.name || "—";
  el.profileSchoolInput.value = school.name || "";
  el.profileLevelInput.value = school.level || "";
  el.profileCityInput.value = school.city || "";
  el.profileEmailInput.value = school.public_contact_email || "";
}

function renderAll() {
  populateFilterOptions();
  renderCharts();
  renderKpisAndInsights();
  renderRecordsTable();
  renderProfileForm();
}

async function fetchProfile() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", state.user.id)
    .single();
  if (error) throw error;
  state.profile = data;

  const { data: school, error: schoolError } = await supabaseClient
    .from("schools")
    .select("*")
    .eq("id", data.school_id)
    .single();
  if (schoolError) throw schoolError;
  state.school = school;
}

async function fetchSurveys() {
  const { data, error } = await supabaseClient
    .from("energy_surveys")
    .select("*")
    .eq("school_id", state.profile.school_id)
    .order("survey_date", { ascending: false })
    .order("survey_time", { ascending: false });
  if (error) throw error;
  state.surveys = data || [];
}

async function syncAll(showMessage = false) {
  if (!state.user) return;
  try {
    await fetchProfile();
    await fetchSurveys();
    renderAll();
    if (showMessage) showToast("Datos sincronizados.");
  } catch (error) {
    console.error(error);
    showToast(`No se pudo sincronizar: ${error.message || "error desconocido"}`);
  }
}

async function fetchSessionAndData() {
  if (!supabaseClient) return;
  const { data: { session } } = await supabaseClient.auth.getSession();
  state.user = session?.user || null;

  if (!state.user) {
    state.profile = null;
    state.school = null;
    state.surveys = [];
    destroyCharts();
    el.authScreen.classList.remove("hidden");
    el.appContent.classList.add("hidden");
    return;
  }

  el.authScreen.classList.add("hidden");
  el.appContent.classList.remove("hidden");
  await syncAll(false);
}

function normalizeSurveyPayload(formData) {
  const payload = Object.fromEntries(formData.entries());
  const selectedEquipment = formData.getAll("equipment");
  const clean = value => String(value ?? "").trim();
  return {
    school_id: state.profile.school_id,
    location_type: clean(payload.location_type),
    location_detail: clean(payload.location_detail) || null,
    survey_date: payload.survey_date,
    survey_time: payload.survey_time,
    shift: clean(payload.shift),
    total_lights: Number(payload.total_lights || 0),
    lights_on: Number(payload.lights_on || 0),
    equipment_in_use: selectedEquipment,
    equipment_other_text: clean(payload.equipment_other_text) || null,
    people_present: String(payload.people_present) === "true",
    natural_light: clean(payload.natural_light),
    observations: clean(payload.observations) || null,
    suggested_improvements: clean(payload.suggested_improvements) || null,
    created_by: state.user.id,
  };
}

function validateSurveyPayload(payload) {
  if (!payload.location_type) return "Seleccioná la ubicación.";
  if (payload.location_type === "Otro" && !payload.location_detail) return "Especificá la ubicación cuando elegís 'Otro'.";
  if (!payload.survey_date) return "Indicá la fecha del relevamiento.";
  if (!payload.survey_time) return "Indicá la hora del relevamiento.";
  if (!payload.shift) return "Seleccioná el turno.";
  if (payload.total_lights < 0) return "La cantidad total de luces no puede ser negativa.";
  if (payload.lights_on < 0) return "La cantidad de luces encendidas no puede ser negativa.";
  if (payload.lights_on > payload.total_lights) return "Las luces encendidas no pueden superar al total de luces.";
  if (!payload.natural_light) return "Indicá el nivel de luz natural.";
  if (!Array.isArray(payload.equipment_in_use)) return "No se pudieron procesar los equipos eléctricos.";
  if (payload.equipment_in_use.includes("Otros") && !payload.equipment_other_text) return "Especificá cuáles son los otros equipos en uso.";
  return null;
}

function refreshLiveValidationBox() {
  const total = Number(el.totalLights.value || 0);
  const on = Number(el.lightsOn.value || 0);
  const peopleSelected = document.querySelector('input[name="people_present"]:checked')?.value;
  const naturalSelected = document.querySelector('input[name="natural_light"]:checked')?.value;

  let message = "Completá el formulario para cargar un nuevo registro.";
  let klass = "report-block";

  if (on > total) {
    message = "Las luces encendidas no pueden superar al total. Ese dato hoy no pasa auditoría ni con fe.";
    klass += " live-warning";
  } else if (peopleSelected === "false" && on > 0) {
    message = "Atención: espacio sin personas pero con luces encendidas. Registralo y describí la mejora sugerida.";
    klass += " live-warning";
  } else if (naturalSelected === "Suficiente" && on > 0) {
    message = "Hay luz natural suficiente y todavía hay luces encendidas. Puede ser un caso de consumo innecesario.";
    klass += " live-warning";
  } else if (total > 0 || on > 0) {
    message = "La combinación cargada parece consistente. Revisá observaciones y mejoras antes de guardar.";
    klass += " live-good";
  }

  el.liveValidationBox.className = klass;
  el.liveValidationBox.textContent = message;
}

async function handleLogin(event) {
  event.preventDefault();
  const btn = document.getElementById("loginSubmitBtn");
  setButtonBusy(btn, true, "Ingresando...", "Ingresar");
  try {
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    showToast("Sesión iniciada.");
  } catch (error) {
    console.error(error);
    showToast(error.message?.includes("fetch") ? "No se pudo conectar con Supabase. Revisá URL, key o red." : (error.message || "No se pudo iniciar sesión."));
  } finally {
    setButtonBusy(btn, false, "Ingresando...", "Ingresar");
  }
}

async function handleSignup(event) {
  event.preventDefault();
  const btn = document.getElementById("signupSubmitBtn");
  setButtonBusy(btn, true, "Creando...", "Crear institución");
  try {
    const form = new FormData(event.currentTarget);
    const { error, data } = await supabaseClient.auth.signUp({
      email: form.get("email"),
      password: form.get("password"),
      options: { data: { school_name: form.get("school_name") } }
    });
    if (error) throw error;
    showToast("Cuenta creada. Revisá el email si activaste confirmación.");
    if (data?.user) await fetchSessionAndData();
  } catch (error) {
    console.error(error);
    showToast(error.message?.includes("fetch") ? "No se pudo conectar con Supabase. Revisá URL, key o red." : (error.message || "No se pudo crear la cuenta."));
  } finally {
    setButtonBusy(btn, false, "Creando...", "Crear institución");
  }
}

async function handleLogout() {
  const btn = document.getElementById("logoutBtn");
  setButtonBusy(btn, true, "Cerrando...", "Cerrar sesión");
  try {
    state.user = null;
    state.profile = null;
    state.school = null;
    state.surveys = [];
    destroyCharts();
    document.getElementById("sidebar").classList.remove("open");
    setActiveView("dashboard");
    el.appContent.classList.add("hidden");
    el.authScreen.classList.remove("hidden");

    const { error } = await supabaseClient.auth.signOut({ scope: "local" });
    if (error) throw error;

    showToast("Sesión cerrada.");
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudo cerrar la sesión.");
  } finally {
    setButtonBusy(btn, false, "Cerrando...", "Cerrar sesión");
  }
}

async function handleSurveySubmit(event) {
  event.preventDefault();
  const btn = document.getElementById("saveSurveyBtn");
  setButtonBusy(btn, true, "Guardando...", "Guardar registro");
  try {
    const formEl = event.currentTarget;
    const payload = normalizeSurveyPayload(new FormData(formEl));
    const validationError = validateSurveyPayload(payload);
    if (validationError) throw new Error(validationError);

    const { error } = await supabaseClient.from("energy_surveys").insert(payload);
    if (error) throw error;

    formEl.reset();
    setDefaultSurveyValues();
    toggleConditionalFields();
    refreshLiveValidationBox();
    showToast("Registro guardado.");
    await syncAll(false);
    setActiveView("records");
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudo guardar el registro.");
  } finally {
    setButtonBusy(btn, false, "Guardando...", "Guardar registro");
  }
}

async function handleDeleteSurvey(id) {
  if (!id) return;
  const ok = window.confirm("Se eliminará este registro. Esta acción no se puede deshacer.");
  if (!ok) return;
  try {
    const { error } = await supabaseClient.from("energy_surveys").delete().eq("id", id);
    if (error) throw error;
    showToast("Registro eliminado.");
    await syncAll(false);
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudo eliminar el registro.");
  }
}

async function handleProfileSubmit(event) {
  event.preventDefault();
  const btn = document.getElementById("saveProfileBtn");
  setButtonBusy(btn, true, "Guardando...", "Guardar cambios");
  try {
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    const { error } = await supabaseClient.from("schools").update(payload).eq("id", state.profile.school_id);
    if (error) throw error;
    showToast("Configuración actualizada.");
    await syncAll(false);
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudieron guardar los cambios.");
  } finally {
    setButtonBusy(btn, false, "Guardando...", "Guardar cambios");
  }
}

async function handleForgotPassword(event) {
  event.preventDefault();
  const btn = document.getElementById("forgotPasswordSubmitBtn");
  setButtonBusy(btn, true, "Enviando...", "Enviar enlace de recuperación");
  try {
    const email = String(document.getElementById("recoveryEmailInput").value || "").trim();
    if (!email) throw new Error("Ingresá tu email.");
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
    if (error) throw error;
    showToast("Revisá tu email. Se envió el enlace de recuperación.");
    document.getElementById("forgotPasswordPanel").classList.add("hidden");
    document.getElementById("recoveryEmailInput").value = "";
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudo enviar el email de recuperación.");
  } finally {
    setButtonBusy(btn, false, "Enviando...", "Enviar enlace de recuperación");
  }
}

async function handleChangePassword(event) {
  event.preventDefault();
  const btn = document.getElementById("changePasswordBtn");
  setButtonBusy(btn, true, "Guardando...", "Cambiar contraseña");
  try {
    const newPassword = String(document.getElementById("newPasswordInput").value || "");
    const confirmPassword = String(document.getElementById("confirmPasswordInput").value || "");
    if (!newPassword || newPassword.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
    if (newPassword !== confirmPassword) throw new Error("Las contraseñas no coinciden.");
    const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (error) throw error;
    document.getElementById("changePasswordForm").reset();
    showToast("Contraseña actualizada correctamente.");
  } catch (error) {
    console.error(error);
    showToast(error.message || "No se pudo cambiar la contraseña.");
  } finally {
    setButtonBusy(btn, false, "Guardando...", "Cambiar contraseña");
  }
}

function exportCsv() {
  const rows = getFilteredSurveys();
  const headers = [
    "survey_date","survey_time","shift","location_type","location_detail","total_lights","lights_on","lights_on_rate",
    "equipment_in_use","people_present","natural_light","observations","suggested_improvements"
  ];
  const csvCell = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const dataRows = rows.map(row => {
    const values = [
      row.survey_date,
      String(row.survey_time || "").slice(0, 5),
      row.shift,
      row.location_type,
      row.location_detail || "",
      row.total_lights,
      row.lights_on,
      `${lightRate(row)}%`,
      parseEquipment(row).join(" | "),
      row.people_present ? "Sí" : "No",
      row.natural_light,
      row.observations || "",
      row.suggested_improvements || "",
    ];
    return values.map(csvCell).join(",");
  });
  downloadFile("relevamientos_energeticos.csv", [headers.join(","), ...dataRows].join("\n"), "text/csv;charset=utf-8;");
}

function exportJson() {
  downloadFile("relevamientos_energeticos.json", JSON.stringify(getFilteredSurveys(), null, 2), "application/json");
}

function downloadReportJson() {
  const payload = {
    generated_at: new Date().toISOString(),
    school: state.school,
    filters: state.filters,
    surveys: getFilteredSurveys(),
  };
  downloadFile("informe_relevamiento_energetico.json", JSON.stringify(payload, null, 2), "application/json");
}

async function downloadViewPdf(viewName) {
  const currentActive = document.querySelector(".nav-link.active")?.dataset?.view || "dashboard";
  const btn = document.getElementById("downloadCurrentPdfBtn");
  const dedicatedBtn = document.getElementById("downloadDashboardPdfBtn");

  if (btn) setButtonBusy(btn, true, "Generando PDF...", "Descargar PDF");
  if (dedicatedBtn) setButtonBusy(dedicatedBtn, true, "Generando PDF...", "Descargar panel PDF");

  try {
    setActiveView(viewName);
    await new Promise(r => setTimeout(r, 450));
    const target = document.getElementById(`${viewName}View`);
    const canvas = await html2canvas(target, { scale: 1.5, useCORS: true, backgroundColor: "#f4f8f5", logging: false });
    const { jsPDF } = window.jspdf;
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? "landscape" : "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgHeight = (canvas.height * pageWidth) / canvas.width;
    let y = 0;
    let remaining = imgHeight;

    pdf.addImage(imgData, "PNG", 0, y, pageWidth, imgHeight);
    remaining -= pageHeight;
    while (remaining > 0) {
      y = remaining - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, y, pageWidth, imgHeight);
      remaining -= pageHeight;
    }

    const safeSchool = (state.school?.name || "escuela").replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_\-]/g, "");
    const date = new Date().toISOString().slice(0, 10);
    pdf.save(`${viewName}_${safeSchool}_${date}.pdf`);
    setActiveView(currentActive);
    showToast("PDF descargado correctamente.");
  } catch (error) {
    console.error(error);
    showToast("No se pudo generar el PDF.");
  } finally {
    if (btn) setButtonBusy(btn, false, "Generando PDF...", "Descargar PDF");
    if (dedicatedBtn) setButtonBusy(dedicatedBtn, false, "Generando PDF...", "Descargar panel PDF");
  }
}

function printCurrentView() {
  window.print();
}

function setDefaultSurveyValues() {
  const now = new Date();
  el.surveyDate.value = now.toISOString().slice(0, 10);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  el.surveyTime.value = `${hh}:${mm}`;
  el.totalLights.value = 0;
  el.lightsOn.value = 0;
}

function toggleConditionalFields() {
  const showLocationDetail = el.locationType.value === "Otro";
  el.locationDetailWrap.classList.toggle("hidden", !showLocationDetail);
  if (!showLocationDetail) el.locationDetail.value = "";

  const showEquipmentOther = el.equipmentOtherToggle.checked;
  el.equipmentOtherWrap.classList.toggle("hidden", !showEquipmentOther);
  if (!showEquipmentOther) el.equipmentOtherText.value = "";
}

function bindFilters() {
  el.filterStartDate.addEventListener("change", e => { state.filters.startDate = e.target.value; renderAll(); });
  el.filterEndDate.addEventListener("change", e => { state.filters.endDate = e.target.value; renderAll(); });
  el.filterLocationType.addEventListener("change", e => { state.filters.locationType = e.target.value; renderAll(); });
  el.filterShift.addEventListener("change", e => { state.filters.shift = e.target.value; renderAll(); });
  el.filterOccupancy.addEventListener("change", e => { state.filters.occupancy = e.target.value; renderAll(); });
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    state.filters = { startDate: "", endDate: "", locationType: "", shift: "", occupancy: "" };
    el.filterStartDate.value = "";
    el.filterEndDate.value = "";
    el.filterLocationType.value = "";
    el.filterShift.value = "";
    el.filterOccupancy.value = "";
    renderAll();
  });
}

function bindUi() {
  document.getElementById("loginForm").addEventListener("submit", handleLogin);
  document.getElementById("signupForm").addEventListener("submit", handleSignup);
  document.getElementById("logoutBtn").addEventListener("click", handleLogout);
  document.getElementById("surveyForm").addEventListener("submit", handleSurveySubmit);
  document.getElementById("profileForm").addEventListener("submit", handleProfileSubmit);
  document.getElementById("changePasswordForm").addEventListener("submit", handleChangePassword);
  document.getElementById("forgotPasswordForm").addEventListener("submit", handleForgotPassword);
  document.getElementById("forgotPasswordBtn").addEventListener("click", () => document.getElementById("forgotPasswordPanel").classList.toggle("hidden"));
  document.getElementById("cancelForgotBtn").addEventListener("click", () => {
    document.getElementById("forgotPasswordPanel").classList.add("hidden");
    document.getElementById("recoveryEmailInput").value = "";
  });
  document.getElementById("syncBtn").addEventListener("click", () => syncAll(true));
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
  document.getElementById("downloadReportJsonBtn").addEventListener("click", downloadReportJson);
  document.getElementById("printReportBtn").addEventListener("click", printCurrentView);
  document.getElementById("downloadDashboardPdfBtn").addEventListener("click", () => downloadViewPdf("dashboard"));
  document.getElementById("downloadCurrentPdfBtn").addEventListener("click", () => {
    const view = document.querySelector(".nav-link.active")?.dataset?.view || "dashboard";
    downloadViewPdf(view);
  });
  document.getElementById("printCurrentViewBtn").addEventListener("click", printCurrentView);
  el.backToDashboardBtn.addEventListener("click", () => setActiveView("dashboard"));
  document.getElementById("menuBtn").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));

  document.querySelectorAll(".nav-link").forEach(btn => {
    btn.addEventListener("click", () => {
      setActiveView(btn.dataset.view);
      document.getElementById("sidebar").classList.remove("open");
    });
  });

  document.querySelectorAll("[data-go-view]").forEach(btn => {
    btn.addEventListener("click", () => setActiveView(btn.dataset.goView));
  });

  el.locationType.addEventListener("change", toggleConditionalFields);
  el.equipmentOtherToggle.addEventListener("change", toggleConditionalFields);
  el.totalLights.addEventListener("input", refreshLiveValidationBox);
  el.lightsOn.addEventListener("input", refreshLiveValidationBox);
  document.querySelectorAll('input[name="people_present"], input[name="natural_light"]').forEach(input => {
    input.addEventListener("change", refreshLiveValidationBox);
  });
  document.getElementById("cancelSurveyBtn").addEventListener("click", () => {
    window.setTimeout(() => {
      setDefaultSurveyValues();
      toggleConditionalFields();
      refreshLiveValidationBox();
    }, 0);
  });

  el.recordsTableBody.addEventListener("click", event => {
    const btn = event.target.closest("button[data-id]");
    if (!btn) return;
    handleDeleteSurvey(btn.dataset.id);
  });

  bindFilters();
}

async function startApp() {
  bindUi();
  setDefaultSurveyValues();
  toggleConditionalFields();
  refreshLiveValidationBox();

  if (!initSupabase()) return;

  supabaseClient.auth.onAuthStateChange((event, session) => {
    state.user = session?.user || null;
    if (event === "PASSWORD_RECOVERY") {
      el.authScreen.classList.add("hidden");
      el.appContent.classList.remove("hidden");
      window.setTimeout(async () => {
        await syncAll(false);
        setActiveView("settings");
        showToast("Ingresá tu nueva contraseña en la sección Seguridad.");
      }, 0);
      return;
    }
    window.setTimeout(() => { fetchSessionAndData(); }, 0);
  });

  await fetchSessionAndData();
}

startApp();
