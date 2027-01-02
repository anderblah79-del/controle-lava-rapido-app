const LOCAL_KEY = "brilhoAuto.servicos.v1";
const supabaseClient = window.supabase.createClient(
  "https://xupskpfwrafshdxvzjxp.supabase.co",
  "sb_publishable_Q7PfmvFBXygA0mMnKiAK9A_WAHrM2U9",
);
const DB_FIELDS = {
  vehicleType: "vehicle_type",
  startDate: "start_date",
  startTime: "start_time",
  endDate: "end_date",
  endTime: "end_time",
  createdAt: "created_at",
};
let services = [];
let authGeneration = 0;
const $ = (id) => document.getElementById(id);
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const dateBR = (value) =>
  value ? new Date(value + "T12:00:00").toLocaleDateString("pt-BR") : "—";
function toDatabase(service) {
  return Object.fromEntries(
    Object.entries(service).map(([key, value]) => [DB_FIELDS[key] || key, value]),
  );
}
function fromDatabase(service) {
  const fields = Object.fromEntries(
    Object.entries(DB_FIELDS).map(([key, value]) => [value, key]),
  );
  return Object.fromEntries(
    Object.entries(service).map(([key, value]) => [fields[key] || key, value]),
  );
}
function readLocalServices() {
  const saved = localStorage.getItem(LOCAL_KEY);
  if (!saved) return [];
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) {
    throw new Error("Os dados locais de serviços não estão em um formato válido.");
  }
  return parsed;
}
async function loadServices() {
  const { data, error } = await supabaseClient
    .from("services")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;

  services = (data || []).map(fromDatabase);
  if (services.length === 0) {
    const localServices = readLocalServices();
    if (localServices.length) {
      const { error: importError } = await supabaseClient
        .from("services")
        .upsert(localServices.map(toDatabase));
      if (importError) throw importError;
      const { data: imported, error: reloadError } = await supabaseClient
        .from("services")
        .select("*")
        .order("created_at", { ascending: false });
      if (reloadError) throw reloadError;
      services = (imported || []).map(fromDatabase);
      toast(`${services.length} serviço(s) local(is) importado(s) para o banco.`);
    }
  }
  render();
}
function reportDatabaseError(action, error) {
  console.error(action, error);
  toast(`${action} Não foi possível concluir; confira a conexão e as permissões.`);
}
async function activateSession(session) {
  const generation = ++authGeneration;
  const message = $("auth-message");
  if (!session) {
    services = [];
    document.body.classList.remove("authenticated");
    $("auth-user").textContent = "";
    render();
    message.textContent = "Entre com seu e-mail e senha.";
    return;
  }

  message.textContent = "Carregando serviços do banco de dados...";
  try {
    await loadServices();
    if (generation !== authGeneration) return;
    $("auth-user").textContent = session.user.email || "";
    document.body.classList.add("authenticated");
  } catch (error) {
    if (generation !== authGeneration) return;
    console.error("Falha ao carregar serviços do Supabase.", error);
    message.textContent =
      "Não foi possível carregar os serviços. Confira a configuração do banco e as políticas RLS.";
  }
}
function esc(v = "") {
  return String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function toast(msg) {
  const el = $("toast");
  clearTimeout(el.toastTimer);
  el.textContent = msg;
  el.classList.add("show");
  el.toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function row(s, history = false) {
  return history
    ? `<tr><td><strong>${esc(s.client)}</strong><br><small>${esc(s.phone || "")}</small></td><td>${esc(s.vehicle)}<br><small>${esc(s.plate || s.vehicleType)}</small></td><td>${esc(s.service)}</td><td>${dateBR(s.startDate)}</td><td>${money(s.price)}</td><td><button class="action-btn" onclick="makePDF('${s.id}')">PDF</button><button class="action-btn" onclick="editService('${s.id}')">Editar</button><button class="action-btn delete" onclick="deleteService('${s.id}')">Excluir</button></td></tr>`
    : `<tr><td><strong>${esc(s.client)}</strong></td><td>${esc(s.vehicle)}</td><td>${esc(s.service)}</td><td>${dateBR(s.startDate)}</td><td>${money(s.price)}</td></tr>`;
}
function render() {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthServices = services.filter(
    (service) => String(service.startDate || "").slice(0, 7) === currentMonth,
  );
  $("stat-total").textContent = monthServices.length;
  $("stat-revenue").textContent = money(
    monthServices.reduce(
      (total, service) => total + Number(service.price || 0),
      0,
    ),
  );
  const recent = [...monthServices]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);
  $("recent-table").innerHTML = recent.map((s) => row(s)).join("");
  $("recent-empty").style.display = recent.length ? "none" : "block";
  const q = $("search").value.toLowerCase(),
    from = $("filter-start").value,
    to = $("filter-end").value;
  const filtered = services
    .filter(
      (s) =>
        (!q ||
          [s.client, s.vehicle, s.plate, s.service]
            .join(" ")
            .toLowerCase()
            .includes(q)) &&
        (!from || s.startDate >= from) &&
        (!to || s.startDate <= to),
    )
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  $("history-table").innerHTML = filtered.map((s) => row(s, true)).join("");
  $("history-empty").style.display = filtered.length ? "none" : "block";
  $("pdf-service").innerHTML =
    '<option value="">Selecione um serviço</option>' +
    services
      .map(
        (s) =>
          `<option value="${s.id}">${esc(s.client)} — ${esc(s.vehicle)} — ${dateBR(s.startDate)}</option>`,
      )
      .join("");
}
function showPage(name) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.toggle("active", p.id === "page-" + name));
  document
    .querySelectorAll(".nav-link")
    .forEach((a) => a.classList.toggle("active", a.dataset.page === name));
  const titles = {
    painel: "Visão geral",
    servicos: "Novo serviço",
    historico: "Histórico de serviços",
    relatorios: "Relatórios PDF",
  };
  $("page-title").textContent = titles[name] || "Visão geral";
  location.hash = name;
}
document.querySelectorAll("[data-page]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    showPage(a.dataset.page);
  }),
);
supabaseClient.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => activateSession(session), 0);
});
$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  $("auth-message").textContent = "Verificando acesso...";
  const values = new FormData(form);
  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: values.get("email"),
      password: values.get("password"),
    });
    if (error) throw error;
  } catch (error) {
    console.error("Falha na autenticação Supabase.", error);
    $("auth-message").textContent =
      "Não foi possível entrar. Confira sua conexão, e-mail e senha.";
  } finally {
    button.disabled = false;
  }
});
$("logout-button").addEventListener("click", async () => {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
  } catch (error) {
    reportDatabaseError("Falha ao sair.", error);
  }
});
window.addEventListener("hashchange", () => {
  const p = location.hash.slice(1);
  if ($("page-" + p)) showPage(p);
});
$("today").textContent = new Date().toLocaleDateString("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
  year: "numeric",
});
$("service-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const f = new FormData(form),
    data = Object.fromEntries(f.entries());
  data.price = Number(data.price);
  data.id = form.dataset.editing || String(Date.now());
  data.createdAt = Date.now();
  const index = services.findIndex((s) => s.id === data.id);
  if (index >= 0) {
    data.createdAt = services[index].createdAt;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { error } = await supabaseClient
      .from("services")
      .upsert(toDatabase(data));
    if (error) throw error;
  } catch (error) {
    reportDatabaseError("Falha ao salvar serviço.", error);
    return;
  } finally {
    button.disabled = false;
  }
  if (index >= 0) {
    services[index] = data;
    toast("Serviço atualizado com sucesso!");
  } else {
    services.push(data);
    toast("Serviço cadastrado com sucesso!");
  }
  delete form.dataset.editing;
  form.reset();
  render();
  showPage("historico");
});
$("new-from-history").onclick = () => {
  $("service-form").reset();
  delete $("service-form").dataset.editing;
  showPage("servicos");
};
["search", "filter-start", "filter-end"].forEach((id) =>
  $(id).addEventListener("input", render),
);
$("clear-filters").onclick = () => {
  ["search", "filter-start", "filter-end"].forEach((id) => ($(id).value = ""));
  render();
};
window.deleteService = async (id) => {
  if (confirm("Deseja realmente excluir este serviço?")) {
    try {
      const { error } = await supabaseClient
        .from("services")
        .delete()
        .eq("id", id);
      if (error) throw error;
    } catch (error) {
      reportDatabaseError("Falha ao excluir serviço.", error);
      return;
    }
    services = services.filter((s) => s.id !== id);
    render();
    toast("Registro excluído.");
  }
};
window.editService = (id) => {
  const s = services.find((x) => x.id === id);
  if (!s) return;
  const form = $("service-form");
  Object.entries(s).forEach(([k, v]) => {
    if (form.elements[k]) form.elements[k].value = v;
  });
  form.dataset.editing = id;
  showPage("servicos");
  window.scrollTo({ top: 0, behavior: "smooth" });
  toast("Edite os campos e salve as alterações.");
};
function normalizePlate(value) {
  return String(value || "")
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase();
}
const serviceForm = $("service-form");
serviceForm.addEventListener("reset", () => {
  delete serviceForm.dataset.lookupPlate;
});
serviceForm.elements.plate.addEventListener("input", (event) => {
  if (serviceForm.dataset.editing) return;
  const plate = normalizePlate(event.currentTarget.value);
  if (plate !== serviceForm.dataset.lookupPlate) {
    delete serviceForm.dataset.lookupPlate;
  }
  if (plate.length !== 7 || plate === serviceForm.dataset.lookupPlate) {
    return;
  }
  const previousService = services
    .filter((service) => normalizePlate(service.plate) === plate)
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))[0];
  if (!previousService) return;
  [
    "client",
    "phone",
    "email",
    "vehicleType",
    "vehicle",
    "color",
    "service",
    "price",
    "notes",
  ].forEach((field) => {
    serviceForm.elements[field].value =
      previousService[field] == null ? "" : previousService[field];
  });
  serviceForm.dataset.lookupPlate = plate;
  toast("Dados do atendimento anterior preenchidos pela placa.");
});
let pdfFontPromise;
function loadPdfFonts() {
  if (!pdfFontPromise) {
    pdfFontPromise = Promise.all(
      ["lato-regular.ttf", "lato-bold.ttf"].map(async (filename) => {
        const response = await fetch(`assets/${filename}`);
        if (!response.ok) {
          throw new Error(`Não foi possível carregar a fonte ${filename}.`);
        }
        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        }
        return btoa(binary);
      }),
    ).catch((error) => {
      pdfFontPromise = null;
      throw error;
    });
  }
  return pdfFontPromise;
}
async function pdfBase() {
  if (!window.jspdf) {
    toast("Não foi possível carregar o gerador de PDF. Verifique sua conexão.");
    return null;
  }
  try {
    const [regularFont, boldFont] = await loadPdfFonts();
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    doc.addFileToVFS("Lato-Regular.ttf", regularFont);
    doc.addFont("Lato-Regular.ttf", "Lato", "normal");
    doc.addFileToVFS("Lato-Bold.ttf", boldFont);
    doc.addFont("Lato-Bold.ttf", "Lato", "bold");
    return doc;
  } catch (error) {
    console.error("Falha ao carregar fontes para o PDF.", error);
    toast("Não foi possível carregar as fontes do PDF. Tente novamente.");
    return null;
  }
}
function pdfHeader(doc, title, subtitle, clientOnly = false) {
  doc.setFillColor(22, 22, 22);
  doc.rect(0, 0, 210, 39, "F");
  doc.setFillColor(197, 158, 66);
  doc.rect(0, 38, 210, 1.5, "F");
  if (window.PDF_LOGO) {
    try {
      doc.addImage(window.PDF_LOGO, "PNG", 169, 5, 26, 26, undefined, "FAST");
    } catch {}
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("Lato", "bold");
  doc.setFontSize(17);
  doc.text("ITAPE WASH", 15, 17);
  doc.setFont("Lato", "normal");
  doc.setFontSize(9);
  doc.text("ESTÉTICA AUTOMOTIVA", 15, 24);
  if (clientOnly) {
    doc.setTextColor(220, 190, 120);
    doc.setFont("Lato", "bold");
    doc.setFontSize(10);
    doc.text("CUIDANDO DO SEU SONHO!", 15, 33);
  }
  doc.setFont("Lato", "bold");
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(title, 15, 52);
  doc.setFont("Lato", "normal");
  doc.setFontSize(9);
  doc.setTextColor(105, 115, 130);
  doc.text(subtitle, 15, 59);
}
function pdfSection(doc, label, items, y) {
  doc.setFillColor(248, 243, 228);
  doc.roundedRect(15, y, 180, 8, 1, 1, "F");
  doc.setTextColor(151, 112, 30);
  doc.setFont("Lato", "bold");
  doc.setFontSize(9);
  doc.text(label.toUpperCase(), 19, y + 5.5);
  let yy = y + 17;
  doc.setTextColor(45, 55, 70);
  doc.setFont("Lato", "normal");
  doc.setFontSize(10);
  items.forEach(([k, v]) => {
    doc.setFont("Lato", "bold");
    doc.text(k + ":", 19, yy);
    doc.setFont("Lato", "normal");
    const lines = doc.splitTextToSize(String(v || "—"), 125);
    doc.text(lines, 63, yy);
    yy += Math.max(7, lines.length * 5);
  });
  return yy + 5;
}
function pdfPixFooter(doc, contentEndY = 0) {
  if (contentEndY > 250) {
    doc.addPage();
  }
  doc.setFillColor(248, 243, 228);
  doc.roundedRect(15, 266, 180, 13, 1, 1, "F");
  doc.setTextColor(151, 112, 30);
  doc.setFont("Lato", "bold");
  doc.setFontSize(9);
  doc.text("CHAVE PIX PARA RECEBIMENTO", 19, 271.5);
  doc.setTextColor(45, 55, 70);
  doc.setFontSize(11);
  doc.text("15 99635-0732", 19, 276.5);
}
async function makePDF(id) {
  const s = services.find((x) => x.id === id);
  if (!s) return;
  const doc = await pdfBase();
  if (!doc) return;
  pdfHeader(
    doc,
    "Ficha de atendimento",
    `Documento gerado em ${new Date().toLocaleString("pt-BR")}`,
    true,
  );
  let y = pdfSection(
    doc,
    "Dados do cliente",
    [
      ["Cliente", s.client],
      ["Telefone", s.phone],
      ["E-mail", s.email],
    ],
    69,
  );
  y = pdfSection(
    doc,
    "Identificação do veículo",
    [
      ["Tipo", s.vehicleType],
      ["Marca / modelo", s.vehicle],
      ["Placa", s.plate],
      ["Cor", s.color],
    ],
    y,
  );
  y = pdfSection(
    doc,
    "Detalhes do serviço",
    [
      ["Serviço", s.service],
      ["Entrada", dateBR(s.startDate) + " " + (s.startTime || "")],
      ["Conclusão", dateBR(s.endDate) + " " + (s.endTime || "")],
      ["Valor", money(s.price)],
      ["Observações", s.notes],
    ],
    y,
  );
  pdfPixFooter(doc);
  doc.setFontSize(8);
  doc.setTextColor(130);
  doc.text("ITAPE WASH • Controle de serviços", 15, 287);
  doc.save(
    `ficha-${(s.client || "cliente").replace(/[^a-z0-9]/gi, "-").toLowerCase()}.pdf`,
  );
}
$("generate-client-pdf").onclick = async () => {
  if (!$("pdf-service").value) {
    toast("Selecione um serviço para gerar a ficha.");
    return;
  }
  await makePDF($("pdf-service").value);
};
$("generate-period-pdf").onclick = async () => {
  const from = $("report-start").value,
    to = $("report-end").value;
  if (!from || !to) {
    toast("Informe a data inicial e a data final.");
    return;
  }
  if (from > to) {
    toast("A data inicial não pode ser maior que a final.");
    return;
  }
  const list = services
    .filter((s) => s.startDate >= from && s.startDate <= to)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const doc = await pdfBase();
  if (!doc) return;
  pdfHeader(
    doc,
    "Relatório de serviços",
    `Período: ${dateBR(from)} até ${dateBR(to)} • Gerado em ${new Date().toLocaleString("pt-BR")}`,
  );
  let y = 70;
  doc.setFontSize(10);
  doc.setTextColor(45, 55, 70);
  doc.text(`Quantidade de serviços: ${list.length}`, 15, y);
  doc.text(
    `Total do período: ${money(list.reduce((a, s) => a + Number(s.price), 0))}`,
    110,
    y,
  );
  y += 12;
  const rows = list.map((s) => [
    dateBR(s.startDate),
    s.client,
    s.vehicle,
    s.service,
    money(s.price),
  ]);
  doc.autoTable
    ? doc.autoTable({
        startY: y,
        head: [["DATA", "CLIENTE", "VEÍCULO", "SERVIÇO", "VALOR"]],
        body: rows,
        styles: { font: "Lato", fontSize: 8 },
        headStyles: { fillColor: [112, 83, 27], fontStyle: "bold" },
      })
    : null;
  if (!doc.autoTable) {
    const headers = ["DATA", "CLIENTE", "VEÍCULO", "SERVIÇO", "VALOR"];
    let widths = [25, 38, 42, 38, 39],
      x = 15;
    doc.setFillColor(112, 83, 27);
    doc.rect(15, y - 5, 180, 9, "F");
    doc.setTextColor(255);
    headers.forEach((h, i) => {
      doc.text(h, x + 1, y);
      x += widths[i];
    });
    y += 10;
    doc.setTextColor(45, 55, 70);
    rows.forEach((r) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      x = 15;
      r.forEach((v, i) => {
        doc.text(
          doc.splitTextToSize(String(v), widths[i] - 2).slice(0, 2),
          x + 1,
          y,
        );
        x += widths[i];
      });
      y += 9;
    });
  }
  const contentEndY = doc.lastAutoTable ? doc.lastAutoTable.finalY : y;
  pdfPixFooter(doc, contentEndY);
  doc.save(`relatorio-${from}-a-${to}.pdf`);
  toast(`${list.length} serviço(s) incluído(s) no relatório.`);
};
render();
if (location.hash && $("page-" + location.hash.slice(1)))
  showPage(location.hash.slice(1));

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      toast("Não foi possível ativar o modo offline.");
    });
  });
}
