(() => {
  "use strict";

  const data = window.STORY_DATA;
  const isDesktopExperience = document.body.dataset.experience === "desktop";
  const story = document.getElementById("story");
  if (!story || !data || !Array.isArray(data.scenes) || data.scenes.length === 0) {
    document.title = "리포트를 불러오지 못했습니다";
    return;
  }

  const navigationDialog = document.getElementById("navigationDialog");
  const videoDialog = document.getElementById("videoDialog");
  const detailDialog = document.getElementById("detailDialog");
  const detailDialogEyebrow = document.getElementById("detailDialogEyebrow");
  const detailDialogTitle = document.getElementById("detailDialogTitle");
  const detailDialogBody = document.getElementById("detailDialogBody");
  const videoFrame = document.getElementById("videoFrame");
  const videoTitle = document.getElementById("videoTitle");
  const videoPublisher = document.getElementById("videoPublisher");
  const videoSummary = document.getElementById("videoSummary");
  const videoScope = document.getElementById("videoScope");
  const videoActions = document.getElementById("videoActions");
  const videoGuide = document.getElementById("videoGuide");
  const activeAct = document.getElementById("activeAct");
  const activeIndex = document.getElementById("activeIndex");
  const totalScenes = document.getElementById("totalScenes");
  const progress = document.getElementById("readingProgress");
  const sceneAnnouncement = document.getElementById("sceneAnnouncement");
  const storyNavIndex = document.getElementById("storyNavIndex");
  const storyNavAct = document.getElementById("storyNavAct");
  const menuButton = document.getElementById("menuButton");
  const previousScene = document.getElementById("previousScene");
  const nextScene = document.getElementById("nextScene");
  const toast = document.getElementById("toast");
  let activeSceneIndex = -1;
  let toastTimer = null;
  let videoInsertTimer = null;
  let videoLoadTimer = null;
  let videoGeneration = 0;
  let navigationTargetIndex = null;
  let navigationUnlockTimer = null;
  let navigationScrollEndHandler = null;
  const dialogTriggers = new WeakMap();

  const pad = (value) => String(value).padStart(2, "0");
  const sourceLine = (source) => `${source.label} · ${source.date}`;
  const resolveImage = (source) => {
    if (!source) return "";
    const mapped = window.STORY_IMAGES && window.STORY_IMAGES[source];
    return mapped || source;
  };
  const responsiveImageAttributes = (source, sizes = "100vw") => {
    if (!source?.endsWith(".webp")) return "";
    const compact = source.replace(/\.webp$/i, "-720.webp");
    return `srcset="${resolveImage(compact)} 720w, ${resolveImage(source)} 1440w" sizes="${sizes}"`;
  };

  function renderVideoGuide(video, context = "inline") {
    const guide = video?.koreanGuide;
    if (!guide?.timeline?.length) return "";

    return `
      <details class="video-guide video-guide--${context}">
        <summary>
          <span>
              <small>${guide.language} 영상</small>
            <strong>한국어 상세 해설</strong>
          </span>
          <span class="video-guide__toggle" aria-hidden="true">
            <span class="video-guide__more">더 보기</span>
            <span class="video-guide__less">접기</span>
          </span>
        </summary>
        <div class="video-guide__body">
          <p class="video-guide__overview">${guide.overview}</p>
          <ol class="video-guide__timeline">
            ${guide.timeline.map((item) => `
              <li>
                <time>${item.time}</time>
                <div>
                  <strong>${item.title}</strong>
                  <p>${item.text}</p>
                </div>
              </li>
            `).join("")}
          </ol>
          ${guide.boundary ? `
            <p class="video-guide__boundary">
              <strong>영상의 해석 범위</strong>
              ${guide.boundary}
            </p>
          ` : ""}
        </div>
      </details>
    `;
  }

  function renderVideoActions(video) {
    const originalUrl = videoPageUrl(video);
    return `
        <p>재생에 문제가 있나요?</p>
      <button type="button" data-reload-dialog-video>다시 불러오기</button>
      ${originalUrl ? `
        <a href="${originalUrl}" target="_blank" rel="noopener noreferrer">
          원본 영상
          <span class="visually-hidden">(새 창)</span>
        </a>
      ` : ""}
    `;
  }

  function renderScenes() {
    story.innerHTML = data.scenes.map((scene, index) => {
      const relatedEvidence = data.supportingEvidence.filter((item) => item.sceneId === scene.id);
      const image = scene.image
        ? `
          <img
            class="scene__background-blur"
            src="${resolveImage(scene.image)}"
            ${responsiveImageAttributes(scene.image)}
            alt=""
            aria-hidden="true"
            loading="${index === 0 ? "eager" : "lazy"}"
          >
          <img
            class="scene__background"
            src="${resolveImage(scene.image)}"
            ${responsiveImageAttributes(scene.image)}
            alt="${scene.imageAlt}"
            loading="${index === 0 ? "eager" : "lazy"}"
            decoding="async"
          >
        `
        : "";

      const metric = scene.comparison?.length
        ? `
          <div class="scene__metric scene__metric--comparison">
            <p>${scene.comparisonLabel || "규모 비교"}</p>
            <ol aria-label="${scene.comparisonLabel || "규모 비교"}">
              ${scene.comparison.map((item) => `
                <li data-tone="${item.tone || "default"}">
                  <span>
                    <span>${item.label}</span>
                    ${item.meta ? `<small>${item.meta}</small>` : ""}
                  </span>
                  <i aria-hidden="true"><b style="--comparison-fill: ${Math.max(0, Math.min(100, Number(item.percent) || 0))}%"></b></i>
                  <strong>${item.value}</strong>
                </li>
              `).join("")}
            </ol>
            ${scene.comparisonNote ? `<small>${scene.comparisonNote}</small>` : ""}
          </div>
        `
        : scene.timeline?.length
        ? `
          <div class="scene__metric scene__metric--timeline">
            <ol class="scene__timeline" aria-label="${scene.timelineLabel || "확인 흐름"}">
              ${scene.timeline.map((item) => `
                <li>
                  <strong>${item.value}</strong>
                  <span>${item.label}</span>
                </li>
              `).join("")}
            </ol>
          </div>
        `
        : scene.metric
          ? `
          <div class="scene__metric">
            <strong>${scene.metric}</strong>
            <span>${scene.metricLabel}</span>
          </div>
        `
          : `
            <div class="scene__metric scene__metric--label-only">
              <span>${scene.metricLabel}</span>
            </div>
          `;

      const meaning = scene.meaning
        ? `
          <div class="scene__meaning">
            <span>한 줄로 보면</span>
            <p>${scene.meaning}</p>
          </div>
        `
        : "";

      const evidenceCount = 1 + (scene.source.references?.length || 0) + relatedEvidence.length;
      const videoCue = scene.video
        ? `
          <button
            class="scene__video-cue"
            type="button"
            data-video-cue="${index}"
            aria-label="현장 영상으로 이동: ${scene.video.title} · ${scene.title.replace("\n", " ")}"
          >
            <span class="scene__video-cue-thumb" aria-hidden="true">
              <img
                src="${resolveImage(scene.videoPoster || scene.image)}"
                ${responsiveImageAttributes(scene.videoPoster || scene.image, "50px")}
                alt=""
                loading="lazy"
                decoding="async"
              >
              <span class="play-button__icon"></span>
            </span>
            <strong>현장 영상 보기</strong>
            <small>근거 ${evidenceCount}개</small>
          </button>
        `
        : "";

      const inlineVideo = scene.video
        ? `
          <article class="scene__video" data-inline-video="${index}">
            <div class="scene__video-stage">
              <button
                class="scene__video-poster"
                type="button"
                data-video-scene="${index}"
                aria-label="영상 재생: ${scene.video.title}"
              >
                <img
                  src="${resolveImage(scene.videoPoster || scene.image)}"
                  ${responsiveImageAttributes(scene.videoPoster || scene.image, "(min-width: 860px) 50vw, calc(100vw - 36px)")}
                  alt=""
                  loading="lazy"
                  decoding="async"
                >
                <span class="scene__video-shade" aria-hidden="true"></span>
                <span class="scene__video-play" aria-hidden="true">
                  <span class="play-button__icon"></span>
                </span>
              </button>
            </div>
            <footer class="scene__video-meta">
              <div>
                <p>VIDEO · ${scene.video.provider}</p>
                <h3>${scene.video.title}</h3>
              </div>
              <span>${scene.video.publisher}</span>
            </footer>
            <div class="scene__video-context">
              <p class="scene__video-summary">${scene.video.summary}</p>
              <p class="scene__video-scope"><strong>영상이 보여주는 범위</strong>${scene.video.scope}</p>
            </div>
            ${renderVideoGuide(scene.video)}
          </article>
        `
        : "";

      const evidence = index === 0
        ? ""
        : `
          <dl class="scene__facts-strip" aria-label="${scene.title.replace("\n", " ")} 핵심 근거">
            ${scene.detail.slice(0, 2).map(([label, value]) => `
              <div>
                <dt>${label}</dt>
                <dd>${value}</dd>
              </div>
            `).join("")}
          </dl>
        `;

      const moreLabel = index === 0
        ? "세부 내용 보기"
        : "근거 및 세부 자료 더 보기";

      const interpretation = scene.interpretation
        ? `
          <section class="scene__interpretation">
            <p>왜 중요할까요</p>
            <strong>${scene.interpretation}</strong>
          </section>
        `
        : "";

      const watch = scene.watch
        ? `
          <section class="scene__watch">
            <p>앞으로 확인할 지표</p>
            <strong>${scene.watch}</strong>
          </section>
        `
        : "";

      const related = relatedEvidence.length
        ? `
          <section class="scene__related">
            <p class="scene__more-heading">함께 볼 자료</p>
            ${relatedEvidence.map((item) => {
              const supportIndex = data.supportingEvidence.indexOf(item);
              return `
                <article class="scene__related-item">
                  <div>
                    <span>${item.type}</span>
                    <h3>${item.title}</h3>
                    <p>${item.scope}</p>
                  </div>
                  <div class="scene__related-actions">
                    ${item.video ? `
                      <button
                        class="source-video-button"
                        type="button"
                        data-support-video="${supportIndex}"
                        aria-label="보강 영상 보기: ${item.video.title}"
                      >
                        <span class="play-button__icon" aria-hidden="true"></span>
                        영상 보기
                      </button>
                    ` : ""}
                    ${item.sourceUrl ? `<a href="${item.sourceUrl}" target="_blank" rel="noopener noreferrer" aria-label="${item.title} 원문 확인 (새 창)">원문 확인</a>` : ""}
                  </div>
                </article>
              `;
            }).join("")}
          </section>
        `
        : "";

      const sourceReferences = [
        ...(scene.source.url ? [{ label: `원문 · ${scene.source.label}`, url: scene.source.url }] : []),
        ...(scene.source.references || [])
      ];

      const more = `
        <details class="scene__more">
          <summary>
            <span>${moreLabel}<small>${scene.source.type}</small></span>
            <span class="scene__more-icon" aria-hidden="true"></span>
          </summary>
          <div class="scene__more-content">
            ${interpretation}
            <dl class="scene__detail-grid">
              ${scene.detail.map(([label, value]) => `
                <div>
                  <dt>${label}</dt>
                  <dd>${value}</dd>
                </div>
              `).join("")}
            </dl>
            ${watch}
            ${related}
            <footer class="scene__source-detail">
              <div>
                <span>${scene.source.type}</span>
                <p><strong>${sourceLine(scene.source)}</strong>${scene.source.scope}</p>
              </div>
              ${sourceReferences.length ? `
                <div class="scene__source-links">
                  ${sourceReferences.map((reference) => `
                    <a href="${reference.url}" target="_blank" rel="noopener noreferrer" aria-label="${reference.label} (새 창)">${reference.label}</a>
                  `).join("")}
                </div>
              ` : ""}
            </footer>
          </div>
        </details>
      `;

      return `
        <section
          class="story-scene${scene.video ? " has-video" : ""}"
          id="scene-${scene.id}"
          data-scene-index="${index}"
          data-media="${scene.mediaMode}"
          data-tone="${scene.tone}"
          style="--object-position: ${scene.objectPosition}"
          aria-labelledby="scene-title-${scene.id}"
          tabindex="-1"
        >
          ${image}
          <div class="scene__shade" aria-hidden="true"></div>
          <div class="scene__inner">
            <div class="scene__content">
              <article class="scene__panel">
                <p class="scene__eyebrow" aria-hidden="true">${scene.eyebrow}</p>
                <h${index === 0 ? "1" : "2"} class="scene__title" id="scene-title-${scene.id}">${scene.title}</h${index === 0 ? "1" : "2"}>
                ${metric}
                ${meaning}
                ${videoCue}
                <p class="scene__support">${scene.support}</p>
                ${more}
              </article>
              ${inlineVideo}
              ${evidence}
            </div>
          </div>
        </section>
      `;
    }).join("");
  }

  function renderNavigation() {
    const groups = [];
    data.scenes.forEach((scene, index) => {
      let group = groups.find((item) => item.name === scene.act);
      if (!group) {
        group = { name: scene.act, scenes: [] };
        groups.push(group);
      }
      group.scenes.push({ scene, index });
    });

    const experienceLink = isDesktopExperience
      ? '<a class="experience-link" href="index.html?view=mobile">모바일판 열기</a>'
      : '<a class="experience-link" href="desktop.html">PC 상세판 열기</a>';

    const glossary = Array.isArray(data.glossary) && data.glossary.length
      ? `
        <section class="nav-reference" aria-labelledby="glossaryTitle">
          <details class="nav-glossary">
            <summary>
              <span>
                <small>QUICK GUIDE</small>
                <strong id="glossaryTitle">용어 쉽게 보기</strong>
              </span>
              <em>${data.glossary.length}개</em>
            </summary>
            <div class="nav-glossary__body">
          <p class="nav-glossary__intro">단위와 단계별 차이를 정리했습니다.</p>
              <dl class="glossary-list">
                ${data.glossary.map((item) => {
                  const sceneIndex = data.scenes.findIndex((scene) => scene.id === item.sceneId);
                  return `
                    <div class="glossary-item">
                      <dt>
                        <span><strong>${item.term}</strong><small>${item.full}</small></span>
                        ${sceneIndex >= 0 ? `
                          <button type="button" data-jump-scene="${sceneIndex}" aria-label="${item.term} 관련 ${pad(sceneIndex + 1)}번 장면으로 이동">
                            ${pad(sceneIndex + 1)}장
                          </button>
                        ` : ""}
                      </dt>
                      <dd>
                        <p>${item.plain}</p>
                        <small>${item.limit}</small>
                      </dd>
                    </div>
                  `;
                }).join("")}
              </dl>
            </div>
          </details>
        </section>
      `
      : "";

    document.getElementById("navigationContent").innerHTML = glossary + groups.map((group) => `
      <section class="nav-group">
        <h3>${group.name}</h3>
        <ol class="nav-list">
          ${group.scenes.map(({ scene, index }) => `
            <li class="nav-item" data-nav-index="${index}">
              <button type="button" data-jump-scene="${index}" aria-label="${pad(index + 1)}번 장면으로 이동: ${scene.title.replace("\n", " ")}">
                <span class="nav-item__index">${pad(index + 1)}</span>
                <span>${scene.title.replace("\n", " ")}</span>
              </button>
            </li>
          `).join("")}
        </ol>
      </section>
    `).join("") + experienceLink;
  }

  function renderDesktopRail() {
    if (!isDesktopExperience) return;

    const rail = document.createElement("aside");
    rail.className = "desktop-rail";
    rail.setAttribute("aria-label", "PC판 장면 목차");
    rail.innerHTML = `
      <p>DOCUMENTARY INDEX</p>
      <ol>
        ${data.scenes.map((scene, index) => `
          <li class="desktop-rail__item" data-desktop-index="${index}">
            <button type="button" data-jump-scene="${index}">
              <span>${pad(index + 1)}</span>
              <strong>${data.indexLabels?.[scene.id] || scene.title.replace("\n", " ")}</strong>
            </button>
          </li>
        `).join("")}
      </ol>
    `;
    document.body.append(rail);
  }

  function openDialog(dialog, trigger) {
    if (!dialog.open) {
      dialogTriggers.set(dialog, trigger instanceof HTMLElement ? trigger : document.activeElement);
      dialog.dataset.restoreFocus = "true";
      document.querySelectorAll(`[aria-controls="${dialog.id}"]`).forEach((control) => {
        control.setAttribute("aria-expanded", String(control === trigger));
      });
      dialog.showModal();
      document.body.classList.add("has-open-dialog");
      window.requestAnimationFrame(() => {
        const firstControl = dialog.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
        firstControl?.focus({ preventScroll: true });
      });
    }
  }

  function closeDialog(dialog, { restoreFocus = true } = {}) {
    if (dialog.open) {
      dialog.dataset.restoreFocus = String(restoreFocus);
      dialog.close();
    }
  }

  function openDetailPanel({ eyebrow, title, content, kind }, trigger) {
    if (!detailDialog || !detailDialogEyebrow || !detailDialogTitle || !detailDialogBody || !content) return;
    detailDialogEyebrow.textContent = eyebrow;
    detailDialogTitle.textContent = title;
    detailDialog.dataset.kind = kind;
    detailDialogBody.replaceChildren(content.cloneNode(true));
    detailDialogBody.scrollTop = 0;
    openDialog(detailDialog, trigger);
    window.requestAnimationFrame(() => {
      detailDialogBody.scrollTop = 0;
    });
  }

  function openSceneDetail(details, trigger) {
    const sceneElement = details.closest(".story-scene");
    const index = Number(sceneElement?.dataset.sceneIndex);
    const scene = data.scenes[index];
    const content = details.querySelector(".scene__more-content");
    if (!scene || !content) return;

    openDetailPanel({
      eyebrow: `${pad(index + 1)} / ${scene.act}`,
      title: scene.title.replace("\n", " "),
      content,
      kind: "scene"
    }, trigger);
  }

  function openVideoGuideDetail(details, trigger) {
    const sceneElement = details.closest(".story-scene");
    const index = Number(sceneElement?.dataset.sceneIndex);
    const scene = data.scenes[index];
    const content = details.querySelector(".video-guide__body");
    if (!scene?.video || !content) return;

    openDetailPanel({
      eyebrow: `VIDEO GUIDE / ${scene.video.provider}`,
      title: "한국어 상세 해설",
      content,
      kind: "video-guide"
    }, trigger);
  }

  function videoPageUrl(video) {
    if (video.provider === "YouTube") {
      return `https://www.youtube.com/watch?v=${video.id}`;
    }
    if (video.provider === "Bilibili") {
      return `https://www.bilibili.com/video/${video.id}/`;
    }
    return "";
  }

  function createVideoIframe(video) {
    const iframe = document.createElement("iframe");
    const embedUrl = new URL(video.embed);
    if (embedUrl.hostname === "www.youtube-nocookie.com" && window.location.origin !== "null") {
      embedUrl.searchParams.set("origin", window.location.origin);
    }
    iframe.src = embedUrl.toString();
    iframe.title = video.title;
    iframe.loading = "eager";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    return iframe;
  }

  function showVideoError(video, generation) {
    if (!videoDialog.open || generation !== videoGeneration) return;

    const error = document.createElement("div");
    error.className = "video-error";
    error.setAttribute("role", "alert");

    const message = document.createElement("p");
    message.textContent = "영상 플레이어를 불러오지 못했습니다.";

    const actions = document.createElement("div");
    actions.className = "video-error__actions";

    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "다시 시도";
    retry.addEventListener("click", () => loadVideo(video));
    actions.append(retry);

    const originalUrl = videoPageUrl(video);
    if (originalUrl) {
      const original = document.createElement("a");
      original.href = originalUrl;
      original.target = "_blank";
      original.rel = "noopener noreferrer";
      original.textContent = "원본 확인";
      actions.append(original);
    }

    error.append(message, actions);
    videoFrame.replaceChildren(error);
    retry.focus();
  }

  function loadVideo(video) {
    window.clearTimeout(videoInsertTimer);
    window.clearTimeout(videoLoadTimer);
    videoGeneration += 1;
    const generation = videoGeneration;
    videoFrame.innerHTML = '<div class="video-loading" aria-live="polite">영상 불러오는 중</div>';

    videoInsertTimer = window.setTimeout(() => {
      if (!videoDialog.open || generation !== videoGeneration) return;

      const iframe = createVideoIframe(video);
      iframe.addEventListener("load", () => {
        window.clearTimeout(videoLoadTimer);
        videoActions?.classList.remove("is-delayed");
      }, { once: true });
      iframe.addEventListener("error", () => showVideoError(video, generation), { once: true });
      videoFrame.replaceChildren(iframe);

      videoLoadTimer = window.setTimeout(() => {
        if (generation === videoGeneration) videoActions?.classList.add("is-delayed");
      }, 12000);
    }, 80);
  }

  function openVideo(video, trigger) {
    document.querySelectorAll(".scene__video.is-playing").forEach((card) => stopInlineVideo(card, false));
    videoTitle.textContent = video.title;
    videoPublisher.textContent = video.publisher;
    videoSummary.textContent = video.summary;
    videoScope.textContent = `적용 범위 · ${video.scope}`;
    if (videoActions) {
      videoActions.innerHTML = renderVideoActions(video);
      videoActions.classList.remove("is-delayed");
      videoActions.querySelector("[data-reload-dialog-video]")?.addEventListener("click", () => loadVideo(video));
    }
    if (videoGuide) {
      videoGuide.innerHTML = renderVideoGuide(video, "dialog");
      videoGuide.hidden = !video.koreanGuide;
    }
    openDialog(videoDialog, trigger);
    loadVideo(video);
  }

  function clearVideo() {
    videoGeneration += 1;
    window.clearTimeout(videoInsertTimer);
    window.clearTimeout(videoLoadTimer);
    videoFrame.innerHTML = '<div class="video-loading" aria-live="polite">영상 불러오는 중</div>';
    if (videoActions) {
      videoActions.replaceChildren();
      videoActions.classList.remove("is-delayed");
    }
    if (videoGuide) {
      videoGuide.replaceChildren();
      videoGuide.hidden = true;
    }
  }

  function stopInlineVideo(card, restoreFocus = true) {
    const trigger = card.querySelector("[data-video-scene]");
    const player = card.querySelector(".scene__inline-player");
    window.clearTimeout(player?._delayTimer);
    player?.remove();
    card.classList.remove("is-playing");
    if (trigger) {
      trigger.hidden = false;
      if (restoreFocus) trigger.focus();
    }
  }

  function stopInlineVideos() {
    document.querySelectorAll(".scene__video.is-playing").forEach((card) => stopInlineVideo(card, false));
  }

  function stopActiveMedia() {
    stopInlineVideos();
    if (videoDialog.open) {
      clearVideo();
      closeDialog(videoDialog, { restoreFocus: false });
    }
  }

  function playInlineVideo(video, trigger, moveFocus = false) {
    const card = trigger.closest(".scene__video");
    const stage = card.querySelector(".scene__video-stage");
    document.querySelectorAll(".scene__video.is-playing").forEach((playingCard) => {
      if (playingCard !== card) stopInlineVideo(playingCard, false);
    });

    const player = document.createElement("div");
    player.className = "scene__inline-player";

    const loading = document.createElement("span");
    loading.className = "video-loading";
    loading.textContent = "영상 불러오는 중";

    const iframe = createVideoIframe(video);
    const delayedNotice = window.setTimeout(() => {
          loading.textContent = "재생이 지연되고 있습니다";
      loading.classList.add("is-delayed");
    }, 8000);
    player._delayTimer = delayedNotice;
    iframe.addEventListener("load", () => {
      window.clearTimeout(delayedNotice);
      loading.remove();
    }, { once: true });

    const close = document.createElement("button");
    close.type = "button";
    close.className = "icon-button scene__inline-close";
    close.setAttribute("aria-label", "영상 닫기");
    close.textContent = "×";
    close.addEventListener("click", () => stopInlineVideo(card, true));

    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "scene__inline-retry";
    retry.textContent = "다시 불러오기";
    retry.addEventListener("click", () => {
      stopInlineVideo(card, false);
      playInlineVideo(video, trigger, true);
    });

    const originalUrl = videoPageUrl(video);
    const original = document.createElement("a");
    original.className = "scene__inline-original";
    original.href = originalUrl;
    original.target = "_blank";
    original.rel = "noopener noreferrer";
    original.textContent = "원본 영상";
    original.setAttribute("aria-label", `${video.title} 원본 영상 (새 창)`);

    player.append(loading, iframe, close, retry, original);
    trigger.hidden = true;
    stage.append(player);
    card.classList.add("is-playing");
    if (moveFocus) requestAnimationFrame(() => close.focus());
  }

  function focusAfterScroll(target) {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
      return;
    }

    let finished = false;
    let frame = 0;
    let previousY = window.scrollY;
    let stableFrames = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      window.removeEventListener("scrollend", finish);
      target.focus({ preventScroll: true });
    };
    const checkSettled = () => {
      if (finished) return;
      const currentY = window.scrollY;
      stableFrames = Math.abs(currentY - previousY) < 1 ? stableFrames + 1 : 0;
      previousY = currentY;
      if (stableFrames >= 4) {
        finish();
        return;
      }
      frame = requestAnimationFrame(checkSettled);
    };
    const timeout = window.setTimeout(() => {
      cancelAnimationFrame(frame);
      finish();
    }, 1800);

    if ("onscrollend" in window) {
      window.addEventListener("scrollend", finish, { once: true });
    } else {
      frame = requestAnimationFrame(checkSettled);
    }
  }

  function jumpToScene(index, moveFocus = true, instant = false) {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = document.querySelector(`[data-scene-index="${index}"]`);
    if (!target) return;
    const releaseNavigationLock = () => {
      if (navigationTargetIndex === null) return;
      const targetIndex = navigationTargetIndex;
      navigationTargetIndex = null;
      window.clearTimeout(navigationUnlockTimer);
      navigationUnlockTimer = null;
      if (navigationScrollEndHandler) {
        window.removeEventListener("scrollend", navigationScrollEndHandler);
        navigationScrollEndHandler = null;
      }
      updateActiveScene(targetIndex);
    };

    if (!isDesktopExperience) {
      document.querySelectorAll(".video-guide[open]").forEach((guide) => {
        if (!target.contains(guide)) guide.open = false;
      });
      syncVideoGuideState();
    }
    closeDialog(navigationDialog, { restoreFocus: false });
    navigationTargetIndex = index;
    window.clearTimeout(navigationUnlockTimer);
    if (navigationScrollEndHandler) {
      window.removeEventListener("scrollend", navigationScrollEndHandler);
      navigationScrollEndHandler = null;
    }
    if (reduceMotion || instant) {
      navigationUnlockTimer = window.setTimeout(releaseNavigationLock, 80);
    } else {
      navigationScrollEndHandler = releaseNavigationLock;
      window.addEventListener("scrollend", navigationScrollEndHandler, { once: true });
      navigationUnlockTimer = window.setTimeout(releaseNavigationLock, 1800);
    }
    updateActiveScene(index, { announce: true });
    target.scrollIntoView({ behavior: reduceMotion || instant ? "auto" : "smooth", block: "start" });
    if (moveFocus) focusAfterScroll(target);
  }

  function setupHashNavigation() {
    let navigationToken = 0;
    let retryTimers = [];
    const cancelRetries = () => {
      navigationToken += 1;
      retryTimers.forEach((timer) => window.clearTimeout(timer));
      retryTimers = [];
    };
    const navigateFromHash = () => {
      const hash = decodeURIComponent(window.location.hash);
      if (!hash.startsWith("#scene-")) return;
      const sceneId = hash.slice("#scene-".length);
      const sceneIndex = data.scenes.findIndex((scene) => scene.id === sceneId);
      if (sceneIndex < 0) return;

      cancelRetries();
      const token = navigationToken;
      const settleOnScene = () => {
        if (token !== navigationToken) return;
        jumpToScene(sceneIndex, false, true);
        requestAnimationFrame(() => {
          if (token === navigationToken) updateActiveScene(sceneIndex);
        });
      };
      requestAnimationFrame(() => {
        requestAnimationFrame(settleOnScene);
        retryTimers = [220, 650, 1300].map((delay) => window.setTimeout(settleOnScene, delay));
      });
    };

    window.addEventListener("hashchange", navigateFromHash);
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((eventName) => {
      window.addEventListener(eventName, cancelRetries, { passive: true });
    });
    navigateFromHash();
  }

  function syncVideoGuideState() {
    if (isDesktopExperience) return;
    const openGuide = document.querySelector(".video-guide[open]");
    document.body.classList.toggle("has-open-video-guide", Boolean(openGuide));
  }

  function updateActiveScene(index, { announce = false } = {}) {
    if (index === activeSceneIndex) return;
    const isReverseEntry = activeSceneIndex >= 0 && index < activeSceneIndex;
    document.body.classList.toggle("is-reverse-scene-entry", isReverseEntry);
    stopActiveMedia();
    activeSceneIndex = index;
    const scene = data.scenes[index];
    document.querySelectorAll(".story-scene").forEach((element, sceneIndex) => {
      element.classList.toggle("is-active", sceneIndex === index);
    });
    syncVideoGuideState();
    document.querySelectorAll(".nav-item").forEach((element, sceneIndex) => {
      element.classList.toggle("is-active", sceneIndex === index);
      const button = element.querySelector("button");
      if (sceneIndex === index) {
        button?.setAttribute("aria-current", "step");
      } else {
        button?.removeAttribute("aria-current");
      }
    });
    document.querySelectorAll(".desktop-rail__item").forEach((element, sceneIndex) => {
      element.classList.toggle("is-active", sceneIndex === index);
      const button = element.querySelector("button");
      if (sceneIndex === index) {
        button?.setAttribute("aria-current", "step");
        const rail = element.closest(".desktop-rail");
        if (rail) {
          const railRect = rail.getBoundingClientRect();
          const itemRect = element.getBoundingClientRect();
          const topBoundary = railRect.top + 10;
          const bottomBoundary = railRect.bottom - 10;
          if (itemRect.top < topBoundary) {
            rail.scrollTop -= topBoundary - itemRect.top;
          } else if (itemRect.bottom > bottomBoundary) {
            rail.scrollTop += itemRect.bottom - bottomBoundary;
          }
        }
      } else {
        button?.removeAttribute("aria-current");
      }
    });
    activeAct.textContent = scene.act;
    activeIndex.textContent = pad(index + 1);
    storyNavIndex.textContent = `${pad(index + 1)}/${pad(data.scenes.length)}`;
    storyNavAct.textContent = scene.act;
    previousScene.disabled = index === 0;
    nextScene.disabled = index === data.scenes.length - 1;
    if (announce) {
      sceneAnnouncement.textContent = `${index + 1}번째 장면, ${scene.title.replace("\n", " ")}`;
    }
    progress.style.width = `${((index + 1) / data.scenes.length) * 100}%`;
    document.title = `${scene.title.replace("\n", " ")} | ${data.title}`;
  }

  function trapDialogFocus(dialog, event) {
    if (event.key !== "Tab" || !dialog.open) return;

    const focusable = [...dialog.querySelectorAll("button:not([disabled]), [href], iframe, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")]
      .filter((element) => !element.hidden && element.getClientRects().length > 0);
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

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

  function setupSceneObserver() {
    const scenes = [...document.querySelectorAll(".story-scene")];
    let frame = 0;

    const updateFromScrollAnchor = () => {
      frame = 0;
      if (navigationTargetIndex !== null) return;
      const anchor = window.innerHeight * 0.52;
      let selected = scenes.find((scene) => {
        const rect = scene.getBoundingClientRect();
        return rect.top <= anchor && rect.bottom > anchor;
      });

      if (!selected) {
        selected = scenes.reduce((closest, scene) => {
          const rect = scene.getBoundingClientRect();
          const distance = Math.abs((rect.top + rect.bottom) / 2 - anchor);
          return !closest || distance < closest.distance ? { scene, distance } : closest;
        }, null)?.scene;
      }

      if (!selected) return;
      const selectedIndex = Number(selected.dataset.sceneIndex);
      if (activeSceneIndex >= 0 && selectedIndex !== activeSceneIndex) {
        const rect = selected.getBoundingClientRect();
        const hysteresis = 14;
        if (selectedIndex > activeSceneIndex && rect.top > anchor - hysteresis) return;
        if (selectedIndex < activeSceneIndex && rect.bottom < anchor + hysteresis) return;
      }
      updateActiveScene(selectedIndex);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(updateFromScrollAnchor);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
  }

  function setupDepthEffect() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const activeScene = document.querySelector(`.story-scene[data-scene-index="${activeSceneIndex}"]`);
      if (!activeScene || activeScene.dataset.media !== "cover") return;
      const rect = activeScene.getBoundingClientRect();
      const position = ((window.innerHeight / 2 - rect.top) / rect.height) - 0.5;
      const offset = Math.max(-9, Math.min(9, position * 18));
      activeScene.style.setProperty("--depth-y", `${offset.toFixed(2)}px`);
    };

    window.addEventListener("scroll", () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  function setupPersistentUiMeasurements() {
    const header = document.querySelector(".site-header");
    const dock = document.querySelector(".bottom-nav");
    if (!header || !dock || !("ResizeObserver" in window)) return;

    const updateOffsets = () => {
      const dockStyle = getComputedStyle(dock);
      const dockVisible = dockStyle.display !== "none";
      const dockRect = dock.getBoundingClientRect();
      const dockAtBottom = dockVisible && dockRect.top > window.innerHeight / 2;
      const dockBottom = dockAtBottom ? Math.max(0, window.innerHeight - dockRect.bottom) : 0;
      document.documentElement.style.setProperty("--header-offset", `${Math.ceil(header.getBoundingClientRect().height)}px`);
      document.documentElement.style.setProperty("--dock-offset", `${dockAtBottom ? Math.ceil(dockRect.height + dockBottom) : 0}px`);
    };

    const observer = new ResizeObserver(updateOffsets);
    observer.observe(header);
    observer.observe(dock);
    window.addEventListener("resize", updateOffsets);
    updateOffsets();
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

  async function shareReport() {
    const shareData = {
      title: data.title,
      text: "규모·자동화·로봇과 AI·고난도 선박 진입을 영상과 근거로 살펴보는 모바일 다큐멘터리",
      url: window.location.href
    };
    closeDialog(navigationDialog);
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        showToast("링크를 복사했습니다");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        showToast("공유를 완료하지 못했습니다");
      }
    }
  }

  function setupEvents() {
    document.querySelector(".skip-link").addEventListener("click", (event) => {
      event.preventDefault();
      const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
      story.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      story.focus({ preventScroll: true });
    });

    menuButton.addEventListener("click", (event) => openDialog(navigationDialog, event.currentTarget));
    document.getElementById("shareButton").addEventListener("click", shareReport);
    document.getElementById("videoCloseButton").addEventListener("click", () => closeDialog(videoDialog));
    videoDialog.addEventListener("close", clearVideo);
    detailDialogBody?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-support-video]");
      if (!button) return;
      const supportIndex = Number(button.dataset.supportVideo);
      const item = data.supportingEvidence[supportIndex];
      if (!item?.video) return;
      const originalTrigger = document.querySelector(
        `.story-scene.is-active [data-support-video="${supportIndex}"]`
      ) || menuButton;
      closeDialog(detailDialog, { restoreFocus: false });
      openVideo(item.video, originalTrigger);
    });

    document.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => closeDialog(button.closest("dialog")));
    });

    [navigationDialog, videoDialog, detailDialog].filter(Boolean).forEach((dialog) => {
      dialog.addEventListener("keydown", (event) => trapDialogFocus(dialog, event));
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.addEventListener("close", () => {
        window.requestAnimationFrame(() => {
          document.body.classList.toggle(
            "has-open-dialog",
            Boolean(document.querySelector("dialog[open]"))
          );
        });
        document.querySelectorAll(`[aria-controls="${dialog.id}"]`).forEach((control) => {
          control.setAttribute("aria-expanded", "false");
        });
        const trigger = dialogTriggers.get(dialog);
        if (dialog.dataset.restoreFocus !== "false" && trigger instanceof HTMLElement && trigger.isConnected) {
          trigger.focus();
        }
        dialog.dataset.restoreFocus = "true";
      });
    });

    document.querySelectorAll("[data-jump-scene]").forEach((button) => {
      button.addEventListener("click", () => jumpToScene(Number(button.dataset.jumpScene), true));
    });

    document.querySelectorAll("[data-video-scene]").forEach((button) => {
      button.addEventListener("click", (event) => {
        const scene = data.scenes[Number(button.dataset.videoScene)];
        playInlineVideo(scene.video, button, event.detail === 0);
      });
    });

    document.querySelectorAll("[data-video-cue]").forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.videoCue);
        const videoPoster = document.querySelector(`[data-inline-video="${index}"] [data-video-scene]`);
        if (!videoPoster) return;
        const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
        videoPoster.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        focusAfterScroll(videoPoster);
      });
    });

    document.querySelectorAll("[data-support-video]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = data.supportingEvidence[Number(button.dataset.supportVideo)];
        if (item?.video) openVideo(item.video, button);
      });
    });

    document.querySelectorAll(".scene__more").forEach((details) => {
      const summary = details.querySelector(":scope > summary");
      if (isDesktopExperience && detailDialog && summary) {
        summary.setAttribute("aria-controls", detailDialog.id);
        summary.setAttribute("aria-expanded", "false");
        summary.addEventListener("click", (event) => {
          event.preventDefault();
          openSceneDetail(details, summary);
        });
      }

      details.addEventListener("toggle", () => {
        details.classList.toggle("is-open", details.open);
        if (details.open && !isDesktopExperience) {
          const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.setTimeout(() => details.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }), 180);
        }
      });
    });

    document.querySelectorAll(".video-guide").forEach((details) => {
      const summary = details.querySelector(":scope > summary");
      if (
        isDesktopExperience
        && detailDialog
        && summary
        && details.classList.contains("video-guide--inline")
      ) {
        summary.setAttribute("aria-controls", detailDialog.id);
        summary.setAttribute("aria-expanded", "false");
        summary.addEventListener("click", (event) => {
          event.preventDefault();
          openVideoGuideDetail(details, summary);
        });
      }

      details.addEventListener("toggle", () => {
        syncVideoGuideState();
        if (details.open && !isDesktopExperience) {
          const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.setTimeout(
            () => details.scrollIntoView({
              behavior: reduceMotion ? "auto" : "smooth",
              block: "nearest"
            }),
            120
          );
        }
      });
    });

    previousScene.addEventListener("click", (event) => {
      jumpToScene(Math.max(0, activeSceneIndex - 1), event.detail === 0);
    });
    nextScene.addEventListener("click", (event) => {
      jumpToScene(Math.min(data.scenes.length - 1, activeSceneIndex + 1), event.detail === 0);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopActiveMedia();
    });
    window.addEventListener("pagehide", stopActiveMedia);

    document.querySelector(".brand").addEventListener("click", (event) => {
      event.preventDefault();
      jumpToScene(0, true);
    });
  }

  renderScenes();
  renderNavigation();
  renderDesktopRail();
  totalScenes.textContent = pad(data.scenes.length);
  setupEvents();
  setupSceneObserver();
  updateActiveScene(0);
  setupDepthEffect();
  setupPersistentUiMeasurements();
  setupHashNavigation();
})();
