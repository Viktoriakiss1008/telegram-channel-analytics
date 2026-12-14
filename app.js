let posts = [];
let selectedRange = 7;
const rangeButtons = document.querySelectorAll(".range-button");
const toast = document.querySelector("#toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

function formatNumber(value) {
  return new Intl.NumberFormat("uk-UA").format(value);
}

function inRange(post) {
  if (!post.date) return false;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - selectedRange + 1);
  return new Date(`${post.date}T12:00:00`) >= cutoff;
}

async function loadAnalytics() {
  try {
    const response = await fetch(`./analytics.json?${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Статус ${response.status}`);
    const data = await response.json();
    posts = Array.isArray(data.posts) ? data.posts : [];
    document.querySelector("#updated-at").textContent =
      `Оновлено ${new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(data.updatedAt))}`;
    render();
  } catch (error) {
    showToast(`Не вдалося завантажити аналітику: ${error.message}`);
  }
}

function render() {
  const filtered = posts.filter(inRange);
  const views = filtered.reduce((sum, post) => sum + Number(post.views || 0), 0);
  const reactions = filtered.reduce((sum, post) => sum + Number(post.reactions || 0), 0);

  document.querySelector("#views-total").textContent = formatNumber(views);
  document.querySelector("#reactions-total").textContent = formatNumber(reactions);
  document.querySelector("#views-average").textContent = formatNumber(filtered.length ? Math.round(views / filtered.length) : 0);
  document.querySelector("#views-change").textContent = `${filtered.length} дописів у періоді`;
  document.querySelector("#reactions-change").textContent =
    views ? `${((reactions / views) * 100).toFixed(1).replace(".", ",")} реакцій на перегляд` : "Немає даних";

  renderChart(filtered);
  renderPosts(filtered);
  renderRecommendations(filtered);
}

function renderChart(filtered) {
  const svg = document.querySelector("#views-chart");
  svg.replaceChildren();
  const values = filtered.length ? [...filtered].reverse() : [{ date: "", views: 0 }];
  const width = 720, height = 240, left = 42, right = 12, top = 16, bottom = 34;
  const chartWidth = width - left - right, chartHeight = height - top - bottom;
  const max = Math.max(...values.map(post => Number(post.views || 0)), 1);

  for (let i = 0; i <= 4; i++) {
    const y = top + chartHeight / 4 * i;
    svg.append(svgLine(left, y, width - right, y, "rgba(255,255,255,.07)", 1));
    const label = svgText(0, y + 4, formatNumber(Math.round(max - max / 4 * i)), "#98a5bd", "11");
    svg.append(label);
  }

  const points = values.map((post, index) => [
    values.length === 1 ? left + chartWidth / 2 : left + chartWidth / (values.length - 1) * index,
    top + chartHeight - Number(post.views || 0) / max * chartHeight
  ]);

  if (points.length > 1) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", points.map(([x,y]) => `${x},${y}`).join(" "));
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#5aa5ff");
    line.setAttribute("stroke-width", "4");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    svg.append(line);
  }

  points.forEach(([x, y], index) => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", x); dot.setAttribute("cy", y); dot.setAttribute("r", "5");
    dot.setAttribute("fill", "#66d9d1"); dot.setAttribute("stroke", "#17233a"); dot.setAttribute("stroke-width", "3");
    svg.append(dot);

    if (values[index].date && (index === 0 || index === points.length - 1 || values.length <= 7)) {
      const label = svgText(x, height - 8,
        new Intl.DateTimeFormat("uk-UA", { day:"2-digit", month:"2-digit" }).format(new Date(`${values[index].date}T12:00:00`)),
        "#98a5bd", "11");
      label.setAttribute("text-anchor", index === 0 ? "start" : index === points.length - 1 ? "end" : "middle");
      svg.append(label);
    }
  });
}

function svgLine(x1,y1,x2,y2,stroke,width) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("x1",x1); line.setAttribute("y1",y1); line.setAttribute("x2",x2); line.setAttribute("y2",y2);
  line.setAttribute("stroke",stroke); line.setAttribute("stroke-width",width);
  return line;
}

function svgText(x,y,text,fill,size) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "text");
  node.setAttribute("x",x); node.setAttribute("y",y); node.setAttribute("fill",fill); node.setAttribute("font-size",size);
  node.textContent = text;
  return node;
}

function renderPosts(filtered) {
  const list = document.querySelector("#posts-list");
  list.replaceChildren();
  if (!filtered.length) {
    list.innerHTML = '<p class="post-date" style="padding:18px 0">За вибраний період дописів немає.</p>';
    return;
  }

  [...filtered].sort((a,b) => b.views-a.views).slice(0,12).forEach(post => {
    const row = document.createElement("article");
    row.className = "post-row";
    const title = document.createElement("div");
    title.className = "post-title";
    title.textContent = post.title;
    const date = document.createElement("span");
    date.className = "post-date";
    date.textContent = post.date ? new Intl.DateTimeFormat("uk-UA",{day:"2-digit",month:"long"}).format(new Date(`${post.date}T12:00:00`)) : "";
    title.append(date);
    row.append(title, metric(post.views,"Переглядів"), metric(post.reactions,"Реакцій"), metric(post.views ? post.reactions/post.views : 0,"Реакція/перегляд"));
    list.append(row);
  });
}

function metric(value,label) {
  const element = document.createElement("div");
  element.className = "post-metric";
  const strong = document.createElement("strong");
  strong.textContent = typeof value === "number" && value < 1 ? `${(value*100).toFixed(1).replace(".",",")}%` : formatNumber(value);
  element.append(strong, document.createTextNode(label));
  return element;
}

function renderRecommendations(filtered) {
  const container = document.querySelector("#recommendations");
  container.replaceChildren();
  if (!filtered.length) {
    container.innerHTML = '<article class="recommendation-card"><strong>Недостатньо даних</strong><p>Публікуйте дописи регулярно, щоб система накопичила статистику.</p></article>';
    return;
  }

  const sorted = [...filtered].sort((a,b) => b.views-a.views);
  const top = sorted[0];
  const averageViews = filtered.reduce((sum,p) => sum+Number(p.views||0),0) / filtered.length;
  const types = ["text","round_video","media"];
  const typePerformance = types.map(type => {
    const items = filtered.filter(post => post.type === type);
    return { type, avg: items.length ? items.reduce((sum,p)=>sum+Number(p.views||0),0)/items.length : 0 };
  }).sort((a,b)=>b.avg-a.avg);
  const names = { text:"текстові розбори", round_video:"круглі відео", media:"фото та відео" };

  const keywordMap = new Map();
  const stopWords = new Set(["для","під","для","допис","з","та","із","на","у","до","про","по","і","або","це","же","як","який","номер","також","була","були","вже"]);
  filtered.forEach(post => {
    String(post.title).toLocaleLowerCase("uk-UA").replace(/[^\p{L}\p{N}\-_]+/gu," ").split(" ").forEach(word => {
      if (word.length >= 4 && !stopWords.has(word)) keywordMap.set(word,(keywordMap.get(word)||0)+1);
    });
  });
  const topics = [...keywordMap.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([word])=>word);

  const cards = [
    { title:"Лідер цього періоду", text:`«${top.title}» набрав ${formatNumber(top.views)} переглядів. Створіть схожий формат на основі цієї теми.` },
    { title:"Найкращий формат", text:`Статистика показує потенціал для «${names[typePerformance[0].type]}» — ${formatNumber(Math.round(typePerformance[0].avg))} переглядів у середньому.` },
    { title:"Тематика аудиторії", text: topics.length ? `Часті теми дописів: ${topics.join(", ")}. Продовжуйте серії з розбором цих тем.` : `Середній показник — ${formatNumber(Math.round(averageViews))} переглядів на допис. Порівнюйте теми дописів послідовно.` }
  ];
  cards.forEach(card => {
    const article = document.createElement("article");
    article.className = "recommendation-card";
    article.innerHTML = `<strong>${card.title}</strong><p>${card.text}</p>`;
    container.append(article);
  });
}

rangeButtons.forEach(button => button.addEventListener("click", () => {
  rangeButtons.forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  selectedRange = Number(button.dataset.range);
  render();
}));

document.querySelector("#refresh").addEventListener("click", loadAnalytics);
document.querySelector("#share").addEventListener("click", async () => {
  const shareData = {
    title: "Аналітика каналу @IT_2026_stydentka",
    text: "Відкрити аналітику каналу",
    url: window.location.href
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Посилання скопійовано.");
    }
  } catch (error) {
    if (error.name !== "AbortError") showToast("Не вдалося поділитися посиланням.");
  }
});
loadAnalytics();
