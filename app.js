const paths = {
  linux: {title:"Linux Foundations",icon:"$_",level:"BEGINNER",description:"Get comfortable with Linux systems and the command line. Learn the building blocks used to administer and secure computers.",modules:["Meet the Linux environment","Navigate files and directories","Work with users and permissions","Understand processes and services","Read basic system logs","Linux security fundamentals"]},
  web: {title:"Web Security Basics",icon:"⌘",level:"BEGINNER",description:"Understand the moving parts of a website and the security principles that help keep applications and their users safe.",modules:["How the web works","HTTP requests and responses","Identity, login and sessions","Input handling and validation","Common web risk concepts","Building safer web habits"]},
  network: {title:"Network Essentials",icon:"⌁",level:"BEGINNER",description:"Build a clear foundation in computer networking so you can understand how devices communicate and where defensive controls fit.",modules:["What is a computer network?","IP addresses and subnet basics","Ports and common protocols","Routers, switches and DNS","Firewalls and network boundaries","Recognising unusual traffic"]},
  ethical: {title:"Ethical Hacking",icon:"⛨",level:"FOUNDATION",description:"Learn the mindset and workflow of authorised security testing. All practical work belongs in systems you own or have explicit permission to test.",modules:["Ethics, permission and scope","The security testing lifecycle","Asset discovery concepts","Understanding exposure and risk","Writing clear findings","Remediation and retesting"]},
  forensics: {title:"Digital Forensics",icon:"⌕",level:"FOUNDATION",description:"Explore how digital investigators handle information carefully, preserve evidence, and build reliable timelines from system artefacts.",modules:["Digital evidence basics","Integrity and chain of custody","Files and metadata","Understanding system logs","Building an event timeline","Writing an investigation summary"]},
  defence: {title:"Device & Mobile Safety",icon:"◈",level:"FOUNDATION",description:"Learn practical defensive habits for protecting phones, accounts, wireless connections, and personal information.",modules:["Secure your everyday devices","Passwords and multi-factor login","App permissions and updates","Wi-Fi and Bluetooth safety","Backups and account recovery","Responding to a suspected compromise"]}
};

const modal = document.getElementById("path-modal");
const list = document.getElementById("module-list");
let selectedPath = null;
let progress = {};
try { progress = JSON.parse(localStorage.getItem("hackerc-progress") || "{}"); } catch { progress = {}; }

function openPath(key) {
  const path = paths[key];
  if (!path) return;
  selectedPath = key;
  document.getElementById("modal-title").textContent = path.title;
  document.getElementById("modal-icon").textContent = path.icon;
  document.getElementById("modal-description").textContent = path.description;
  document.getElementById("modal-level").textContent = path.level;
  list.innerHTML = "";
  path.modules.forEach((name, index) => {
    const row = document.createElement("div");
    row.className = "module-row";
    const done = Boolean(progress[key] && progress[key].includes(index));
    const number = String(index + 1).padStart(2, "0");
    row.innerHTML = '<span class="module-num">' + number + '</span><div><b></b><small>Lesson preview · Coming soon</small></div><span class="module-state">' + (done ? "✓" : "○") + '</span>';
    row.querySelector("b").textContent = name;
    list.appendChild(row);
  });
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}
function closePath() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}
document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openPath(button.dataset.open)));
document.getElementById("modal-close").addEventListener("click", closePath);
modal.addEventListener("click", event => { if (event.target === modal) closePath(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closePath(); });
document.getElementById("start-path").addEventListener("click", () => {
  if (!selectedPath) return;
  if (selectedPath === "linux") { window.location.href = "linux.html"; return; }
  const path = paths[selectedPath];
  const note = document.querySelector(".modal-note");
  note.textContent = path.title + " is outlined in the learning map. Its full course will be built after Linux Foundations.";
});
document.getElementById("menu-toggle").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("show"));
document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => document.getElementById("sidebar").classList.remove("show")));
