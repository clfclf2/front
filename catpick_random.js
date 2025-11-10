(function ($) {
  const apiKey = "DEMO-API-KEY";
  const BASE_URL = "https://api.thecatapi.com/v1";

  const $gallery = $("#gallery"),
    $status = $("#status"),
    $msg = $("#messageArea"),
    $breedSelect = $("#breedSelect"),
    $searchInput = $("#searchInput"),
    $lightbox = $("#lightbox"),
    $modalImg = $lightbox.find("img"),
    $modalInfo = $lightbox.find(".info"),
    $modalFavBtn = $("#modalFavBtn"),
    $nameInput = $("#nameInput"),
    $nameSuggestBtn = $("#nameSuggestBtn");

  const $quizModal = $("#quizModal"),
    $quizImg = $("#quizImg"),
    $quizOptions = $("#quizOptions"),
    $quizCount = $("#quizCount"),
    $quizScore = $("#quizScore");

  let lang = "ko",
    currentTab = "all",
    lastLoaded = [],
    breedsList = [],
    modalCurrent = null;
  const LS_FAV = "catFavorites",
    LS_THEME = "theme";

  const getFavs = () => JSON.parse(localStorage.getItem(LS_FAV) || "[]");
  const setFavs = (arr) => localStorage.setItem(LS_FAV, JSON.stringify(arr));
  const isFav = (url) => getFavs().some((f) => f.url === url);

  const showMessage = (msg, ms = 1500) => {
    $msg.html(`<div class='message'>${msg}</div>`);
    if (ms) setTimeout(() => $msg.empty(), ms);
  };
  const setStatus = (text) => $status.text(text);

  // 🌙 다크모드
  const applyTheme = (mode) => {
    document.body.setAttribute("data-theme", mode);
    $("#themeToggle").text(mode === "dark" ? "☀️" : "🌙");
  };
  const initTheme = () => applyTheme(localStorage.getItem(LS_THEME) || "light");
  $("#themeToggle").on("click", () => {
    const mode =
      document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem(LS_THEME, mode);
    applyTheme(mode);
  });

  // 🐾 이름 추천
  const nameKo = ["모찌", "치즈", "루나", "코코", "하양", "밤이"];
  const nameEn = ["Luna", "Coco", "Mochi", "Navi", "Milo", "Oreo"];
  $nameSuggestBtn.on("click", () => {
    const pool = lang === "ko" ? nameKo : nameEn;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    $nameInput.val(pick);
  });

  // 🎨 카드 렌더링
  function renderCats(cats) {
    $gallery.empty();
    if (!cats.length) return showMessage("결과 없음");

    cats.forEach((cat) => {
      const name = cat.name || cat.breeds?.[0]?.name || "랜덤 고양이";
      const origin = cat.origin || cat.breeds?.[0]?.origin || "-";
      const temp = cat.temp || cat.breeds?.[0]?.temperament || "-";
      const life = cat.life || cat.breeds?.[0]?.life_span || "-";
      const fav = getFavs().find((f) => f.url === cat.url);
      const assigned = fav?.assignedName || "";

      const $card = $(`
        <article class="cat-card">
          <img src="${cat.url}" alt="${name}">
          <button class="fav-btn ${fav ? "on" : ""}">${fav ? "★" : "☆"}</button>
          <div class="cat-info">
            <strong>품종:</strong> ${name}
            ${assigned ? `<span class="name-badge">#${assigned}</span>` : ""}
            <br><strong>원산지:</strong> ${origin}
            <br><strong>성격:</strong> ${temp}
            <br><strong>수명:</strong> ${life}년
          </div>
        </article>
      `);

      $card.find(".fav-btn").on("click", (e) => {
        e.stopPropagation();
        toggleFavorite(
          { url: cat.url, name, origin, temp, life, assignedName: assigned },
          e.currentTarget
        );
      });
      $card.on("click", (e) => {
        if ($(e.target).hasClass("fav-btn")) return;
        openModal({
          url: cat.url,
          name,
          origin,
          temp,
          life,
          assignedName: assigned,
        });
      });
      $gallery.append($card);
    });
  }

  // ❤️ 즐겨찾기
  function toggleFavorite(cat, btn) {
    const favs = getFavs();
    const idx = favs.findIndex((f) => f.url === cat.url);
    if (idx > -1) {
      favs.splice(idx, 1);
      showMessage("즐겨찾기 해제");
      if (btn) $(btn).removeClass("on").text("☆");
    } else {
      favs.push(cat);
      showMessage("즐겨찾기 추가");
      if (btn) $(btn).addClass("on").text("★");
    }
    setFavs(favs);
    if (currentTab === "fav") renderCats(getFavs());
  }

  // 📦 모달
  function openModal(data) {
    modalCurrent = data;
    $modalImg.attr("src", data.url);
    $modalInfo.html(`
      <p><b>품종:</b> ${data.name}</p>
      <p><b>원산지:</b> ${data.origin}</p>
      <p><b>성격:</b> ${data.temp}</p>
      <p><b>수명:</b> ${data.life}년</p>
    `);
    $nameInput.val(data.assignedName || "");
    $modalFavBtn.text(isFav(data.url) ? "즐겨찾기 해제" : "즐겨찾기 추가");
    $lightbox.fadeIn(200);
  }
  $(".close-btn").on("click", () => $(".modal-overlay").fadeOut(150));
  $modalFavBtn.on("click", () => {
    if (!modalCurrent) return;
    const data = { ...modalCurrent, assignedName: $nameInput.val().trim() };
    toggleFavorite(data, null);
  });

  // 🔎 검색
  async function searchCats() {
    const kw = $searchInput.val().trim();
    if (!kw) return showMessage("검색어를 입력하세요.");
    const br = await $.ajax({
      url: `${BASE_URL}/breeds/search?q=${kw}`,
      headers: { "x-api-key": apiKey },
    });
    if (!br.length) return showMessage("검색 결과 없음");
    const ids = br.map((b) => b.id).join(",");
    const cats = await $.ajax({
      url: `${BASE_URL}/images/search?limit=8&breed_ids=${ids}`,
      headers: { "x-api-key": apiKey },
    });
    renderCats(cats);
  }

  // 🧩 퀴즈
  let quizStep = 0,
    quizScore = 0;
  const updateHUD = () => {
    $quizCount.text(`문제: ${quizStep}/10`);
    $quizScore.text(`점수: ${quizScore}`);
  };
  async function makeQuiz() {
    const opts = breedsList.sort(() => Math.random() - 0.5).slice(0, 4);
    const ans = opts[Math.floor(Math.random() * 4)];
    const img = await $.ajax({
      url: `${BASE_URL}/images/search?limit=1&breed_ids=${ans.id}`,
      headers: { "x-api-key": apiKey },
    });
    $quizImg.attr("src", img[0]?.url);
    $quizOptions.empty();
    opts.forEach((b) => {
      const $btn = $(`<button class="btn quiz-option">${b.name}</button>`);
      $btn.on("click", () => {
        if (b.name === ans.name) {
          quizScore += 10;
          showMessage("정답! +10");
        } else showMessage(`오답 😹 정답: ${ans.name}`);
        quizStep++;
        if (quizStep >= 10)
          return showMessage(`퀴즈 종료! 총점: ${quizScore}`, 2500);
        updateHUD();
        makeQuiz();
      });
      $quizOptions.append($btn);
    });
    updateHUD();
  }

  $("#quizOpenBtn, #quizStartBtn").on("click", () => {
    quizStep = 0;
    quizScore = 0;
    makeQuiz();
    $quizModal.fadeIn(150);
  });
  $("#quizEndBtn").on("click", () => $quizModal.fadeOut(150));

  // 🌐 이벤트
  $("#reloadBtn").on("click", () => loadCats());
  $("#tabAll").on("click", () => {
    currentTab = "all";
    loadCats();
  });
  $("#tabFav").on("click", () => {
    currentTab = "fav";
    renderCats(getFavs());
  });
  $("#searchBtn").on("click", searchCats);
  $("#resetSearchBtn").on("click", () => {
    $searchInput.val("");
    loadCats();
  });
  $breedSelect.on("change", () => loadCats($breedSelect.val()));

  async function loadBreeds() {
    const res = await $.ajax({
      url: `${BASE_URL}/breeds`,
      headers: { "x-api-key": apiKey },
    });
    breedsList = res;
    $breedSelect.empty().append(`<option value="">모든 품종</option>`);
    res.forEach((b) =>
      $breedSelect.append(`<option value="${b.id}">${b.name}</option>`)
    );
  }

  async function loadCats(breedId = "") {
    setStatus("불러오는 중...");
    let url = `${BASE_URL}/images/search?limit=8&has_breeds=true`;
    if (breedId) url += `&breed_ids=${breedId}`;
    const res = await $.ajax({ url, headers: { "x-api-key": apiKey } });
    lastLoaded = res;
    renderCats(res);
    setStatus(`${res.length}마리 로드됨`);
  }

  $(document).ready(() => {
    initTheme();
    loadBreeds();
    loadCats();
  });
})(jQuery);
