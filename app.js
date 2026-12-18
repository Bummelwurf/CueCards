/* =========================================================
   PokéTask · Pocket Orga — App-Controller, Simey Spring Physics,
   Bild-Upload & Automatische Motiv-Farbadaption
   ========================================================= */

(function () {
  'use strict';

  var APP_VERSION = '1.0.0';
  var STORAGE_KEY = 'poketask_pocket_v3';
  var DECKS_STORAGE_KEY = 'poketask_decks_v1';
  var ACTIVE_DECK_KEY = 'poketask_active_deck_v1';
  var STAGED_DISCARD_KEY = 'poketask_staged_discard_v1';
  var SORT_STORAGE_KEY = 'poketask_sort_v1';
  var GRID_ORDER_KEY = 'poketask_grid_order_v1';
  var BACKUP_META_KEY = 'poketask_last_backup_at';
  var CARD_COLOR_MODE_KEY = 'poketask_card_color_mode_v1';
  var DECK_LAYOUT_MODE_KEY = 'poketask_deck_layout_v1';
  var DOCK_POSITION_KEY = 'poketask_dock_position_v1';
  var UI_SCALE_KEY = 'poketask_ui_scale_v1';
  var DECK_ACCENT_KEY = 'poketask_deck_accent_v1';
  var SOUND_ENABLED_KEY = 'poketask_sound_enabled_v1';
  var DECK_BAR_VISIBLE_COUNT_DESKTOP = 4;
  var DECK_BAR_VISIBLE_COUNT_MOBILE = 1;
  function isMobileDeckViewport() {
    return !!(window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
  }
  function getDeckBarVisibleCount() {
    return isMobileDeckViewport()
      ? DECK_BAR_VISIBLE_COUNT_MOBILE
      : DECK_BAR_VISIBLE_COUNT_DESKTOP;
  }
  function getMobileDeckScrollStep() {
    if (!elProjectDeckList) return 164;
    var firstBox = elProjectDeckList.querySelector('.deckbox-card[data-deck-id]');
    return (firstBox ? firstBox.offsetWidth : 146) + 18;
  }
  var DEFAULT_IMG_SRC = 'assets/default-card.png';
  var Engine = window.TaskEngine;
  var Progression = window.PoketaskProgression;
  var isApplyingCloudSnapshot = false;
  var isDemoPreviewMode = false;
  var preDemoLocalSnapshot = null;

  var state = {
    tasks: [],
    decks: [],
    deckBarOffset: 0,
    activeDeckId: 'all',
    newDeckColor: '#CD1719',
    pendingDeckImageData: null,
    editingDeckImageId: null,
    editingDeckId: null,
    account: null,
    pendingTargetItemId: null,
    bagPocket: 'items',
    bagVariant: 1,
    bagEnabled: false,
    cardColorMode: 'category',
    deckLayoutMode: 'symmetric',
    dockPosition: 'bottom',
    uiScale: 100,
    deckAccentUi: true,
    selectedBagKey: null,
    boosterCards: [],
    boosterRevealedCount: 0,
    boosterOpening: false,
    filterStatus: 'open',
    filterElement: 'all',
    filterRarity: 'all',
    searchQuery: '',
    archiveSearchQuery: '',
    archiveMonthFilter: 'all',
    sortBy: 'manual',
    gridOrder: [],
    forgeElement: 'grafik',
    forgeSubtasks: [
      { title: '', desc: '', power: 30 }
    ],
    selectedTaskId: null,
    editingTaskId: null,
    newestTaskId: null,
    suppressNextClick: false,
    editMode: false,
    forgeOpen: false,
    stagedDiscardIds: [],
    pendingImageData: null,
    pendingImagePalette: null,
    pendingImageFit: 'cover',
    pendingImageZoom: 1,
    pendingImageOffsetX: 0,
    pendingImageOffsetY: 0,
    pendingDeckImageFit: 'cover',
    pendingDeckImageZoom: 1,
    pendingDeckImageOffsetX: 0,
    pendingDeckImageOffsetY: 0
  };

  // DOM-Referenzen
  var elGrid = document.getElementById('card-grid');
  var elEmpty = document.getElementById('empty-state');
  var elForm = document.getElementById('task-form');
  var elForgeModalTitle = document.getElementById('forge-modal-title');
  var elForgeSubmitBtn = document.getElementById('btn-submit');
  var elForgeDeleteBtn = document.getElementById('btn-forge-delete');
  var elForgeDropzone = document.getElementById('forge-dropzone');
  var elInputTitle = document.getElementById('task-title');
  var elOverride = document.getElementById('rarity-override');
  var elForgeRarityLabel = document.getElementById('forge-rarity-label');
  var elForgeCategoryPicker = document.getElementById('forge-category-picker');
  var elForgeSubtasksList = document.getElementById('forge-subtasks-list');
  var elForgeDeckSelect = document.getElementById('forge-deck-select');
  var elInputDueDate = document.getElementById('task-due-date');
  var elForgeClearDueBtn = document.getElementById('btn-forge-clear-due');
  var elInputFolder = document.getElementById('task-folder-url');
  var elForgeOpenFolderBtn = document.getElementById('btn-forge-open-folder');
  var elForgePreviewSlot = document.getElementById('forge-preview-slot');

  var elProjectDeckBar = document.getElementById('project-deck-bar');
  var elProjectDeckList = document.getElementById('project-deck-list');
  var elDeckStickerPile = document.getElementById('deck-sticker-pile');
  var elDeckStickerInfo = document.getElementById('deck-sticker-info');
  var elDeckStickerInfoTitle = document.getElementById('deck-sticker-info-title');
  var elDeckStickerInfoDesc = document.getElementById('deck-sticker-info-desc');
  var elMobileStickerDrawerBtn = document.getElementById('btn-mobile-sticker-drawer');
  var elMobileStickerTray = document.getElementById('mobile-sticker-tray');
  var elMobileStickerStrip = document.getElementById('mobile-sticker-strip');
  var elMobileStickerTrayTitle = document.getElementById('mobile-sticker-tray-title');
  var elMobileStickerTrayDesc = document.getElementById('mobile-sticker-tray-desc');
  var mobileStickerDrawerOpen = false;
  var mobileSelectedStickerId = 'fertig';
  var isMobileStickerDragging = false;
  var DECK_STICKERS = [
    { id: 'fertig',  label: 'Fertig', src: 'assets/stickers/fertig.png',  deckW: 98, desc: 'Abgeschlossen & bereit fürs Archiv' },
    { id: 'wartet',  label: 'Wartet', src: 'assets/stickers/wartet.png',  deckW: 72, desc: 'Pausiert & wartet auf Rückmeldung' },
    { id: 'go',      label: 'GO!',    src: 'assets/stickers/go.png',      deckW: 75, desc: 'Freigegeben & direkt startklar' },
    { id: 'faellig', label: 'Fällig', src: 'assets/stickers/faellig.png', deckW: 87, desc: 'Deadline rückt näher' },
    { id: 'prio-1',  label: 'Prio 1', src: 'assets/stickers/prio-1.png',  deckW: 72, desc: 'Höchste Priorität & zuerst erledigen' },
    { id: 'prio-2',  label: 'Prio 2', src: 'assets/stickers/prio-2.png',  deckW: 78, desc: 'Hohe Priorität & direkt nach Prio 1' }
  ];
  var justLandedStickerUid = null;
  var suppressNextDeckClick = false;
  var activeDeckTouchDrag = false;
  var closedHoverLockDeckId = null;
  var closingAnimDeckId = null;

  function getDeckStickerMeta(stickerId) {
    return DECK_STICKERS.find(function (s) { return s.id === stickerId; }) || null;
  }

  function showDeckStickerInfo(stickerId) {
    var meta = getDeckStickerMeta(stickerId);
    if (!elDeckStickerInfo || !meta) return;
    if (elDeckStickerInfoTitle) elDeckStickerInfoTitle.textContent = meta.label;
    if (elDeckStickerInfoDesc) elDeckStickerInfoDesc.textContent = meta.desc || '';
    elDeckStickerInfo.classList.add('is-visible');
  }

  function hideDeckStickerInfo() {
    if (!elDeckStickerInfo) return;
    elDeckStickerInfo.classList.remove('is-visible');
  }
  var elDeckWorkspace = document.getElementById('deck-workspace');
  var elActiveDeckTitle = document.getElementById('active-deck-title');
  var elActiveDeckStats = document.getElementById('active-deck-stats');
  var elActiveDeckFolderBtn = document.getElementById('btn-active-deck-folder');
  var elManageDecksBtn = document.getElementById('btn-manage-decks');
  var elDeckModal = document.getElementById('deck-modal');
  var elDeckBackdrop = document.getElementById('deck-backdrop');
  var elDeckModalStage = document.getElementById('deck-modal-stage');
  var elDeckModalTitle = document.getElementById('deck-modal-title');
  var elDeckClose = document.getElementById('deck-close');
  var elDeckCreateForm = document.getElementById('deck-create-form');
  var elCreateDeckBtn = document.getElementById('btn-create-deck');
  var elDeleteDeckBtn = document.getElementById('btn-delete-deck');
  var elDeckNameInput = document.getElementById('deck-name-input');
  var elDeckColorPicker = document.getElementById('deck-color-picker');
  var elDeckFolderInput = document.getElementById('deck-folder-input');
  var elDeckCopyFolderBtn = document.getElementById('btn-deck-copy-folder');
  var elDeckImgInput = document.getElementById('deck-image-input');
  var elDeckPickImgBtn = document.getElementById('btn-deck-pick-img');
  var elDeckCropToggleBtn = document.getElementById('btn-deck-crop-toggle');
  var elDeckCropDrawer = document.getElementById('deck-crop-drawer');
  var elDeckCropCloseBtn = document.getElementById('btn-deck-crop-close');
  var elDeckCropEmptyHint = document.getElementById('deck-crop-empty-hint');
  var elDeckClearImgDrawerBtn = document.getElementById('btn-deck-clear-img-drawer');
  var elDeckPreviewChip = document.getElementById('deck-preview-chip');
  var elDeckPreviewThumb = document.getElementById('deck-preview-thumb');
  var elDeckClearImgBtn = document.getElementById('btn-deck-clear-img');
  var elDeckRowImgInput = document.getElementById('deck-row-image-input');
  var elDeckLivePreview = document.getElementById('deck-live-preview');
  var elDeckManagerList = document.getElementById('deck-manager-list');
  var elDeckCropControls = document.getElementById('deck-crop-controls');
  var elDeckFitBtn = document.getElementById('btn-deck-fit');
  var elDeckCropResetBtn = document.getElementById('btn-deck-crop-reset');
  var elDeckZoomSlider = document.getElementById('deck-zoom-slider');
  var elDeckZoomVal = document.getElementById('deck-zoom-val');
  var elDeckPanXSlider = document.getElementById('deck-pan-x');
  var elDeckPanXVal = document.getElementById('deck-pan-x-val');
  var elDeckPanYSlider = document.getElementById('deck-pan-y');
  var elDeckPanYVal = document.getElementById('deck-pan-y-val');

  var elTaskImgInput = document.getElementById('task-image-input');
  var elPickImgBtn = document.getElementById('btn-pick-image');
  var elPreviewChip = document.getElementById('upload-preview-chip');
  var elPreviewThumb = document.getElementById('upload-preview-thumb');
  var elClearImgBtn = document.getElementById('btn-clear-image');
  var elForgeCropControls = document.getElementById('forge-crop-controls');
  var elForgeFitBtn = document.getElementById('btn-forge-fit');
  var elForgeCropResetBtn = document.getElementById('btn-forge-crop-reset');
  var elForgeZoomSlider = document.getElementById('forge-zoom-slider');
  var elForgeZoomVal = document.getElementById('forge-zoom-val');
  var elForgePanXSlider = document.getElementById('forge-pan-x');
  var elForgePanXVal = document.getElementById('forge-pan-x-val');
  var elForgePanYSlider = document.getElementById('forge-pan-y');
  var elForgePanYVal = document.getElementById('forge-pan-y-val');

  var elCountOpen = document.getElementById('count-open');
  var elCountDone = document.getElementById('count-done');
  var elCountRare = document.getElementById('count-rare');
  var elBadgeOpen = document.getElementById('tab-badge-open');
  var elBadgeToday = document.getElementById('tab-badge-today');
  var elBadgeDone = document.getElementById('tab-badge-done');
  var elBadgeAll = document.getElementById('tab-badge-all');
  var elArchiveStrap = document.getElementById('btn-archive-strap');
  var elDeckCarouselNav = document.getElementById('deck-carousel-nav');
  var elDeckPrevBtn = document.getElementById('btn-deck-prev');
  var elDeckNextBtn = document.getElementById('btn-deck-next');
  var elDeckCarouselDots = document.getElementById('deck-carousel-dots');
  var elAllDecksToggle = document.getElementById('btn-all-decks-toggle');
  var elArchiveSearchInput = document.getElementById('archive-search-input');
  var elArchiveSearchClear = document.getElementById('btn-archive-search-clear');
  var elArchiveMonthBtn = document.getElementById('btn-archive-month');
  var elArchiveMonthBadge = document.getElementById('archive-month-badge');
  var elArchiveMonthPopover = document.getElementById('archive-month-popover');
  var elPlayerLevel = document.getElementById('player-level');
  var elPlayerXpText = document.getElementById('player-xp-text');
  var elPlayerXpFill = document.getElementById('player-xp-fill');
  var elRarityFilter = document.getElementById('rarity-filter');
  var elEffortSvgOutline = document.getElementById('effort-svg-outline');
  var elEffortSvgSkirt = document.getElementById('effort-svg-skirt');
  var elEffortSvgFace = document.getElementById('effort-svg-face');
  var elDockCatMobileSeg = document.getElementById('dock-cat-mobile-seg');
  var elMobileCatBtn = document.getElementById('btn-mobile-cat-filter');
  var elDockEffortMobileSeg = document.getElementById('dock-effort-mobile-seg');
  var elMobileEffortBtn = document.getElementById('btn-mobile-effort-filter');
  var elMobileEffortBadge = document.getElementById('mobile-effort-badge');
  var elDevMenuWrap = document.getElementById('dev-menu-wrap');
  var elDevMenuBtn = document.getElementById('btn-dev-menu');
  var elDevMenuPopover = document.getElementById('dev-menu-popover');
  var elDevOptionsBtn = document.getElementById('btn-dev-options');
  var elDevPassBar = document.getElementById('dev-pass-bar');
  var elDevPassInput = document.getElementById('dev-pass-input');
  var elAppVersionLabel = document.getElementById('app-version-label');
  var elUndoBtn = document.getElementById('btn-undo');
  var elRedoBtn = document.getElementById('btn-redo');
  var elShortcutsInfoBtn = document.getElementById('btn-shortcuts-info');
  var elShortcutsModal = document.getElementById('shortcuts-modal');
  var elShortcutsBackdrop = document.getElementById('shortcuts-modal-backdrop');
  var elShortcutsClose = document.getElementById('btn-shortcuts-close');
  var elShortcutsKeyboardStage = document.getElementById('shortcuts-keyboard-stage');
  var elShortcutsLegend = document.getElementById('shortcuts-legend');
  var elTutorialOpenBtn = document.getElementById('btn-tutorial-open');
  var elTutorialOverlay = document.getElementById('tutorial-overlay');
  var elTutorialBackdrop = document.getElementById('tutorial-backdrop');
  var elTutorialSpotlight = document.getElementById('tutorial-spotlight');
  var elTutorialStage = document.getElementById('tutorial-stage');
  var elTutorialDogImg = document.getElementById('tutorial-dog-img');
  var elTutorialBubble = document.getElementById('tutorial-bubble');
  var elTutorialTapHint = document.getElementById('tutorial-tap-hint');
  var elTutorialStepBadge = document.getElementById('tutorial-step-badge');
  var elTutorialTitle = document.getElementById('tutorial-title');
  var elTutorialText = document.getElementById('tutorial-text');
  var elTutorialDots = document.getElementById('tutorial-dots');
  var elTutorialPrevBtn = document.getElementById('btn-tutorial-prev');
  var elTutorialNextBtn = document.getElementById('btn-tutorial-next');
  var elTutorialCloseBtn = document.getElementById('btn-tutorial-close');
  var elBackupExportBtn = document.getElementById('btn-backup-export');
  var elBackupImportBtn = document.getElementById('btn-backup-import');
  var elBackupImportFile = document.getElementById('backup-import-file');
  var elBackupLastMeta = document.getElementById('backup-last-meta');
  var elBackupModal = document.getElementById('backup-restore-modal');
  var elBackupModalBackdrop = document.getElementById('backup-modal-backdrop');
  var elBackupModalClose = document.getElementById('btn-backup-modal-close');
  var elBackupModalFile = document.getElementById('backup-modal-file');
  var elBackupModalStats = document.getElementById('backup-modal-stats');
  var elBackupCancelBtn = document.getElementById('btn-backup-cancel');
  var elBackupConfirmBtn = document.getElementById('btn-backup-confirm');
  var elResetBtn = document.getElementById('btn-reset-demo');
  var elForgeSection = document.getElementById('forge-section');
  var elForgeBackdrop = document.getElementById('forge-backdrop');
  var elForgeModalStage = document.getElementById('forge-modal-stage');
  var elForgeDrawer = document.getElementById('forge-drawer');
  var elForgeDrawerToggleBtn = document.getElementById('btn-forge-drawer-toggle');
  var elForgeDrawerCloseBtn = document.getElementById('btn-forge-drawer-close');
  var elForgeCropEmptyHint = document.getElementById('forge-crop-empty-hint');
  var elForgeClearImgDrawerBtn = document.getElementById('btn-forge-clear-img-drawer');
  var elForgeClose = document.getElementById('forge-close');
  var elForgeToggleBtn = document.getElementById('btn-forge-toggle');
  var elMobileSwitchToDeckBtn = document.getElementById('btn-mobile-switch-to-deck');
  var elMobileSwitchToCardBtn = document.getElementById('btn-mobile-switch-to-card');
  var elDualCreateMirror = document.getElementById('dual-create-mirror');
  var elDualMirrorA = document.getElementById('dual-create-mirror-a');
  var elDualMirrorB = document.getElementById('dual-create-mirror-b');
  var activeDualMirror = elDualMirrorA;
  var spareDualMirror = elDualMirrorB;
  var dualCreateMode = null;
  var dualMirrorRefreshTimer = null;
  var elDockCreatePopover = document.getElementById('dock-create-popover');
  var elCreateCardBtn = document.getElementById('btn-create-card');
  var elCreateDeckBtn = document.getElementById('btn-create-deck');
  var elEditModeBtn = document.getElementById('btn-edit-mode');
  var elAccountBtn = document.getElementById('btn-account-modal');
  var elPlayerAvatar = document.getElementById('player-avatar');
  var elPlayerName = document.getElementById('player-name');
  var elPlayerStreak = document.getElementById('player-streak');

  var elAccountModal = document.getElementById('account-modal');
  var elAccountBackdrop = document.getElementById('account-backdrop');
  var elAccountClose = document.getElementById('account-close');
  var elAccountHeroAvatar = document.getElementById('account-hero-avatar');
  var elAccountRankBadge = document.getElementById('account-rank-badge');
  var elAccountLevelBadge = document.getElementById('account-level-badge');
  var elAccountXpFill = document.getElementById('account-xp-fill');
  var elAccountXpNote = document.getElementById('account-xp-note');
  var elAccountNameInput = document.getElementById('account-name-input');
  var elAccountAvatarPicker = document.getElementById('account-avatar-picker');
  var elAccountStatCompleted = document.getElementById('account-stat-completed');
  var elAccountStatStreak = document.getElementById('account-stat-streak');
  var elAccountStatShield = document.getElementById('account-stat-shield');
  var elExportBackupBtn = document.getElementById('btn-export-backup');
  var elImportBackupBtn = document.getElementById('btn-import-backup');
  var elBackupFileInput = document.getElementById('backup-file-input');
  var elBackupStatus = document.getElementById('account-backup-status');
  var elCloudAuthBtn = document.getElementById('btn-cloud-auth');
  var elCloudStatusDot = document.getElementById('cloud-status-dot');
  var elAccountCloudStatus = document.getElementById('account-cloud-status');
  var elAccountCloudOpenBtn = document.getElementById('btn-account-cloud-open');
  var elAccountCloudSyncBtn = document.getElementById('btn-account-cloud-sync');
  var elAccountCloudLogoutBtn = document.getElementById('btn-account-cloud-logout');
  var elCloudAuthModal = document.getElementById('cloud-auth-modal');
  var elCloudAuthBackdrop = document.getElementById('cloud-auth-backdrop');
  var elCloudAuthClose = document.getElementById('cloud-auth-close');
  var elTabCloudSignin = document.getElementById('tab-cloud-signin');
  var elTabCloudSignup = document.getElementById('tab-cloud-signup');
  var elCloudAuthForm = document.getElementById('cloud-auth-form');
  var elCloudAuthUsername = document.getElementById('cloud-auth-username');
  var elCloudAuthPassword = document.getElementById('cloud-auth-password');
  var elCloudAuthHint = document.getElementById('cloud-auth-hint');
  var elCloudAuthError = document.getElementById('cloud-auth-error');
  var elCloudAuthSubmit = document.getElementById('btn-cloud-auth-submit');
  var cloudAuthMode = 'signin';
  var elCardSearchInput = document.getElementById('card-search-input');
  var elSearchClearBtn = document.getElementById('btn-search-clear');
  var elCardSortSelect = document.getElementById('card-sort-select');
  var elSortDropdownWrap = document.getElementById('sort-dropdown-wrap');
  var elSortDropdownBtn = document.getElementById('btn-sort-dropdown');
  var elSortDropdownLabel = document.getElementById('sort-dropdown-label');
  var elSortDropdownMenu = document.getElementById('sort-dropdown-menu');

  function syncSortDropdownUi() {
    var val = (elCardSortSelect && elCardSortSelect.value) || state.sortBy || 'manual';
    if (elSortDropdownLabel && elCardSortSelect) {
      var opt = elCardSortSelect.options[elCardSortSelect.selectedIndex];
      if (opt) elSortDropdownLabel.textContent = opt.textContent;
    }
    if (elSortDropdownMenu) {
      elSortDropdownMenu.querySelectorAll('.sort-dropdown-option').forEach(function (btn) {
        var active = btn.getAttribute('data-sort') === val;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
  }

  function closeSortDropdown() {
    if (elSortDropdownMenu) elSortDropdownMenu.hidden = true;
    if (elSortDropdownBtn) {
      elSortDropdownBtn.classList.remove('is-open');
      elSortDropdownBtn.setAttribute('aria-expanded', 'false');
    }
  }

  var elBagEdgeDock = document.getElementById('bag-edge-dock');
  var elBagEdgeBtn = document.getElementById('btn-bag-edge');
  var elBagEdgeImg = document.getElementById('bag-edge-img');
  var elBagWatermarkRig = document.getElementById('bag-watermark-rig');
  var elBagWmFrontClosed = document.getElementById('bag-wm-front-closed');
  var elBagWmFrontOpen = document.getElementById('bag-wm-front-open');
  var elBagWmSideClosed = document.getElementById('bag-wm-side-closed');
  var elBagWmSideOpen = document.getElementById('bag-wm-side-open');
  var elBagEdgeDot = document.getElementById('bag-edge-dot');
  var elBagVariantBtn = document.getElementById('btn-bag-variant');
  var elBagToggleBtn = document.getElementById('btn-bag-toggle');
  var elCardColorModeBtn = document.getElementById('btn-card-color-mode');
  var elDeckAccentModeBtn = document.getElementById('btn-deck-accent-mode');
  var elDeckLayoutModeBtn = document.getElementById('btn-deck-layout-mode');
  var elSoundToggleBtn = document.getElementById('btn-sound-toggle');
  var elDockPositionBtn = document.getElementById('btn-dock-position-mode');
  var elUiScaleBtn = document.getElementById('btn-ui-scale-mode');
  var elExcelImportBtn = document.getElementById('btn-excel-import');
  var elExcelImportFile = document.getElementById('excel-import-file');
  var elExcelImportModal = document.getElementById('excel-import-modal');
  var elExcelImportBackdrop = document.getElementById('excel-import-backdrop');
  var elExcelImportClose = document.getElementById('btn-excel-import-close');
  var elExcelImportFilename = document.getElementById('excel-import-filename');
  var elExcelImportDeck = document.getElementById('excel-import-deck');
  var elExcelImportDateMode = document.getElementById('excel-import-date-mode');
  var elExcelImportSmartSplit = document.getElementById('excel-import-smart-split');
  var elExcelImportIncludeDone = document.getElementById('excel-import-include-done');
  var elExcelImportList = document.getElementById('excel-import-list');
  var elExcelImportSummary = document.getElementById('excel-import-summary');
  var elExcelImportCancel = document.getElementById('btn-excel-import-cancel');
  var elExcelImportConfirm = document.getElementById('btn-excel-import-confirm');
  var elDiscardDock = document.getElementById('discard-pile-dock');
  var elDiscardBtn = document.getElementById('btn-discard-pile');
  var elDiscardIcon = document.getElementById('discard-pile-icon');
  var elDiscardTitle = document.getElementById('discard-pile-title');
  var elDiscardSub = document.getElementById('discard-pile-sub');
  var elDiscardCount = document.getElementById('discard-pile-count');
  var elCommitDiscardBtn = document.getElementById('btn-commit-discard');
  var elDiscardCardBack = document.getElementById('discard-card-back');
  var elHydrationWidget = document.getElementById('hydration-widget');
  var elHydrationFill = document.getElementById('hydration-fill');
  var elHydrationPct = document.getElementById('hydration-pct');
  var elHydrationBottles = document.getElementById('hydration-bottles');
  var elDockBottleBtn = document.getElementById('btn-dock-bottle');
  var elEnergyPopOverlay = document.getElementById('energy-pop-overlay');
  var elEnergyPopCardSlot = document.getElementById('energy-pop-card-slot');
  var elEnergyPopReward = document.getElementById('energy-pop-reward');
  var elEnergyPopNote = document.getElementById('energy-pop-note');
  var energyPopTimer = null;

  var elItemsModal = document.getElementById('items-modal');
  var elItemsBackdrop = document.getElementById('items-backdrop');
  var elItemsClose = document.getElementById('items-close');
  var elBagXpReadout = document.getElementById('bag-xp-readout');
  var elBagPackPill = document.getElementById('bag-pack-pill');
  var elBagPrevPocket = document.getElementById('bag-prev-pocket');
  var elBagNextPocket = document.getElementById('bag-next-pocket');
  var elBagPocketLabel = document.getElementById('bag-pocket-label');
  var elBagPocketTabs = document.getElementById('bag-pocket-tabs');
  var elBagBoosterDot = document.getElementById('bag-booster-dot');
  var elBagItemList = document.getElementById('bag-item-list');
  var elBagPreviewName = document.getElementById('bag-preview-name');
  var elBagPreviewDesc = document.getElementById('bag-preview-desc');
  var elBagPreviewCardBtn = document.getElementById('bag-preview-card-btn');
  var elBagActionBtn = document.getElementById('bag-action-btn');
  var elItemTargetPicker = document.getElementById('item-target-picker');
  var elItemTargetTitle = document.getElementById('item-target-title');
  var elItemTargetList = document.getElementById('item-target-list');
  var elItemTargetCancel = document.getElementById('btn-item-target-cancel');

  var elBoosterModal = document.getElementById('booster-modal');
  var elBoosterBackdrop = document.getElementById('booster-backdrop');
  var elBoosterClose = document.getElementById('booster-close');
  var elBoosterPackWrap = document.getElementById('booster-pack-wrap');
  var elBoosterPackBtn = document.getElementById('booster-pack-btn');
  var elBoosterFlash = document.getElementById('booster-flash');
  var elBoosterRevealArea = document.getElementById('booster-reveal-area');
  var elBoosterCardsGrid = document.getElementById('booster-cards-grid');
  var elRevealAllBtn = document.getElementById('btn-reveal-all');
  var elBoosterDoneBtn = document.getElementById('btn-booster-done');

  var elToastContainer = document.getElementById('toast-container');

  // Inspektor Modal DOM
  var elModal = document.getElementById('inspector-modal');
  var elModalBackdrop = document.getElementById('inspector-backdrop');
  var elModalClose = document.getElementById('inspector-close');
  var elModalSlot = document.getElementById('inspector-card-slot');
  var elModalTitle = document.getElementById('inspector-title');
  var elModalTitleInput = document.getElementById('inspector-title-input');
  var elModalCategoryPicker = document.getElementById('inspector-category-picker');
  var elModalRaritySelect = document.getElementById('inspector-rarity-select');
  var elModalRarityLabel = document.getElementById('inspector-rarity-label');
  var elModalSubtasksList = document.getElementById('inspector-subtasks-list');
  var elModalDeckSelect = document.getElementById('inspector-deck-select');
  var elModalDueDateInput = document.getElementById('inspector-due-date');
  var elModalClearDueBtn = document.getElementById('btn-inspector-clear-due');
  var elModalFolderInput = document.getElementById('inspector-folder-input');
  var elModalOpenFolderBtn = document.getElementById('btn-inspector-open-folder');
  var elViewOpenFolderBtn = document.getElementById('btn-view-open-folder');
  var elModalImgInput = document.getElementById('inspector-image-input');
  var elModalUploadBtn = document.getElementById('btn-inspector-upload');
  var elModalPreviewChip = document.getElementById('inspector-preview-chip');
  var elModalPreviewThumb = document.getElementById('inspector-preview-thumb');
  var elModalFitBtn = document.getElementById('btn-inspector-fit');
  var elModalResetImgBtn = document.getElementById('btn-inspector-reset-img');
  var elCropControls = document.getElementById('inspector-crop-controls');
  var elZoomSlider = document.getElementById('inspector-zoom-slider');
  var elZoomVal = document.getElementById('inspector-zoom-val');
  var elPanXSlider = document.getElementById('inspector-pan-x');
  var elPanXVal = document.getElementById('inspector-pan-x-val');
  var elPanYSlider = document.getElementById('inspector-pan-y');
  var elPanYVal = document.getElementById('inspector-pan-y-val');
  var elCropResetBtn = document.getElementById('btn-inspector-crop-reset');
  var elModalCompleteBtn = document.getElementById('btn-complete-task');
  var elModalDeleteBtn = document.getElementById('btn-delete-task');
  var elConfettiLayer = document.getElementById('confetti-layer');

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function adjust(val, fromMin, fromMax, toMin, toMax) {
    return toMin + ((toMax - toMin) * (val - fromMin)) / (fromMax - fromMin);
  }

  function createStarterDecks() {
    var preset = window.CUECARDS_DEMO_PRESET;
    if (preset && Array.isArray(preset.decks) && preset.decks.length > 0) {
      return JSON.parse(JSON.stringify(preset.decks));
    }
    return [
      { id: 'deck-inbox', name: 'Tagesgeschäft', color: '#282727', folderPath: '', imageData: null, imageFit: 'cover', imageZoom: 1, imageOffsetX: 0, imageOffsetY: 0 },
      { id: 'deck-web', name: 'Website & Digital', color: '#CD1719', folderPath: '', imageData: null, imageFit: 'cover', imageZoom: 1, imageOffsetX: 0, imageOffsetY: 0 },
      { id: 'deck-print', name: 'Print & Katalog', color: '#0284c7', folderPath: '', imageData: null, imageFit: 'cover', imageZoom: 1, imageOffsetX: 0, imageOffsetY: 0 }
    ];
  }

  var MAX_HISTORY = 40;
  var historyStack = [];
  var historyIndex = -1;
  var historyReady = false;
  var isRestoringHistory = false;
  var historyCommitPending = false;

  function captureHistorySnapshot() {
    return JSON.stringify({
      tasks: state.tasks,
      decks: state.decks,
      stagedDiscardIds: state.stagedDiscardIds || [],
      gridOrder: state.gridOrder || []
    });
  }

  function syncUndoRedoButtons() {
    if (elUndoBtn) elUndoBtn.disabled = historyIndex <= 0;
    if (elRedoBtn) elRedoBtn.disabled = historyIndex >= historyStack.length - 1;
  }

  function commitHistorySnapshot() {
    if (!historyReady || isRestoringHistory) return;
    var snap = captureHistorySnapshot();
    if (historyIndex >= 0 && historyStack[historyIndex] === snap) return;
    if (historyIndex < historyStack.length - 1) {
      historyStack = historyStack.slice(0, historyIndex + 1);
    }
    historyStack.push(snap);
    if (historyStack.length > MAX_HISTORY) {
      historyStack.shift();
    }
    historyIndex = historyStack.length - 1;
    syncUndoRedoButtons();
  }

  function scheduleHistoryCommit() {
    if (!historyReady || isRestoringHistory || historyCommitPending) return;
    historyCommitPending = true;
    Promise.resolve().then(function () {
      historyCommitPending = false;
      commitHistorySnapshot();
    });
  }

  function initHistory() {
    historyReady = true;
    historyStack = [captureHistorySnapshot()];
    historyIndex = 0;
    syncUndoRedoButtons();
  }

  function applyHistoryIndex(nextIdx) {
    if (nextIdx < 0 || nextIdx >= historyStack.length) return;
    var parsed;
    try {
      parsed = JSON.parse(historyStack[nextIdx]);
    } catch (e) {
      return;
    }
    isRestoringHistory = true;
    historyCommitPending = false;
    state.tasks = Array.isArray(parsed.tasks) ? parsed.tasks.map(migrateTaskRarity) : [];
    state.decks = Array.isArray(parsed.decks) ? parsed.decks : [];
    state.stagedDiscardIds = Array.isArray(parsed.stagedDiscardIds) ? parsed.stagedDiscardIds : [];
    state.gridOrder = Array.isArray(parsed.gridOrder) ? parsed.gridOrder : [];
    if (state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned' && !getDeckById(state.activeDeckId)) {
      state.activeDeckId = 'all';
    }
    historyIndex = nextIdx;
    saveDecks();
    saveState();
    populateDeckSelects();
    renderGrid();
    if (elModal && !elModal.hidden && state.selectedTaskId) {
      if (state.tasks.some(function (t) { return t.id === state.selectedTaskId; })) {
        renderInspectorContent();
      } else {
        closeInspector(true);
      }
    }
    isRestoringHistory = false;
    syncUndoRedoButtons();
  }

  function performUndo() {
    if (historyIndex > 0) applyHistoryIndex(historyIndex - 1);
  }

  function performRedo() {
    if (historyIndex < historyStack.length - 1) applyHistoryIndex(historyIndex + 1);
  }

  function saveDecks() {
    if (!isDemoPreviewMode) {
      try {
        localStorage.setItem(DECKS_STORAGE_KEY, JSON.stringify(state.decks));
        localStorage.setItem(ACTIVE_DECK_KEY, state.activeDeckId || 'all');
      } catch (e) {}
    }
    scheduleHistoryCommit();
    if (!isDemoPreviewMode && !isApplyingCloudSnapshot && window.BreuerCloud) {
      window.BreuerCloud.schedulePush();
    }
  }

  function getDeckById(deckId) {
    if (!deckId) return null;
    return state.decks.find(function (d) { return d.id === deckId; }) || null;
  }

  function getActiveDecks() {
    return state.decks.filter(function (d) { return d && !d.archived; });
  }

  function getArchivedDecks() {
    return state.decks.filter(function (d) { return !!(d && d.archived); });
  }

  function getActiveDeckById(deckId) {
    var d = getDeckById(deckId);
    return (d && !d.archived) ? d : null;
  }

  function getDefaultDeckId() {
    var active = getActiveDecks();
    return active.length ? active[0].id : '';
  }

  function loadDecks() {
    try {
      var rawDecks = localStorage.getItem(DECKS_STORAGE_KEY);
      if (rawDecks) {
        var parsedDecks = JSON.parse(rawDecks);
        if (Array.isArray(parsedDecks) && parsedDecks.length > 0) {
          state.decks = parsedDecks.map(function (d, idx) {
            return {
              id: (d && d.id) || ('deck-' + idx),
              name: (d && d.name) || ('Deck ' + (idx + 1)),
              color: (d && d.color) || '#CD1719',
              folderPath: (d && d.folderPath) || '',
              imageData: (d && d.imageData) || null,
              imageFit: (d && d.imageFit) || 'cover',
              imageZoom: (d && typeof d.imageZoom === 'number') ? d.imageZoom : 1,
              imageOffsetX: (d && typeof d.imageOffsetX === 'number') ? d.imageOffsetX : 0,
              imageOffsetY: (d && typeof d.imageOffsetY === 'number') ? d.imageOffsetY : 0,
              stickers: Array.isArray(d && d.stickers) ? d.stickers : [],
              archived: !!(d && d.archived),
              archivedAt: (d && typeof d.archivedAt === 'number') ? d.archivedAt : null
            };
          });
        }
      }
      var savedActive = localStorage.getItem(ACTIVE_DECK_KEY);
      if (savedActive && (savedActive === 'all' || savedActive === 'unassigned' || getActiveDeckById(savedActive))) {
        state.activeDeckId = savedActive;
      }
    } catch (e) {}

    if (!state.decks.length) {
      state.decks = createStarterDecks();
      state.activeDeckId = 'all';
      saveDecks();
    }
  }

  function getTasksInActiveDecks() {
    return state.tasks.filter(function (t) { return !!(t && t.deckId && getActiveDeckById(t.deckId)); });
  }

  function getTasksInActiveDeck() {
    if (state.activeDeckId === 'unassigned') {
      return state.tasks.filter(function (t) { return !(t && t.deckId && getDeckById(t.deckId)); });
    }
    if (state.activeDeckId === 'all') {
      return getTasksInActiveDecks();
    }
    return state.tasks.filter(function (t) { return t.deckId === state.activeDeckId; });
  }

  function createStarterDeck() {
    var preset = window.CUECARDS_DEMO_PRESET;
    if (preset && Array.isArray(preset.tasks) && preset.tasks.length > 0) {
      return JSON.parse(JSON.stringify(preset.tasks)).map(function (t) {
        if (t && t.element === 'kampagne') t.element = 'grafik';
        migrateTaskRarity(t);
        if (t && t.deckId && !getDeckById(t.deckId)) t.deckId = '';
        if (t && !t.deckId) t.deckId = '';
        return t;
      });
    }
    var samples = [
      { title: 'Vektorgrafik für Icon erstellen', note: 'SVG Export', override: '1' },
      { title: 'Flyer Design Mockup erstellen', note: 'Reverse Holo', override: '2' },
      { title: 'Video-Reel Animation erstellen', note: 'Cosmos Galaxy', override: '3' },
      { title: 'Marken-Konzept erstellen', note: 'Hoch', override: '4' },
      { title: 'Produktkatalog 2027 erstellen', note: 'Rainbow Rare', override: '5' },
      { title: 'Neue Unternehmens-Website erstellen', note: 'Secret Rare Gold', override: '6' }
    ];
    return samples.map(function (s, idx) {
      var card = Engine.createTaskCard(s.title, s.note, s.override, null, 'cover', null);
      card.id = 'starter-' + idx;
      card.createdAt = Date.now() - (samples.length - idx) * 1000;
      if (card.element === 'web') card.deckId = 'deck-web';
      else if (card.element === 'print') card.deckId = 'deck-print';
      else card.deckId = getDefaultDeckId();
      return card;
    });
  }

  function migrateTaskRarity(t) {
    if (!t) return t;
    if (t.rarityVersion !== 2) {
      var legacyMap = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5, 9: 6 };
      t.rarity = legacyMap[t.rarity] || 1;
      t.rarityVersion = 2;
    }
    t.rarity = Math.max(1, Math.min(6, parseInt(t.rarity, 10) || 1));
    return t;
  }

  // Backfill für ältere gespeicherte Karten mit eigenem Bild (data:-URL) ohne Palette
  function ensureCustomPalettes() {
    state.tasks.forEach(function (task) {
      if (task.imageData && !task.palette && task.imageData.indexOf('data:image/') === 0) {
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement('canvas');
          var w = Math.min(180, img.naturalWidth || 120);
          var h = Math.min(180, img.naturalHeight || 120);
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            var data = ctx.getImageData(0, 0, w, h).data;
            task.palette = Engine.computePaletteFromPixels(data, w, h);
            saveState();
            renderGrid();
            if (state.selectedTaskId === task.id) renderInspectorContent();
          } catch (e) {
            // Ignorieren
          }
        };
        img.src = task.imageData;
      }
    });
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.tasks = parsed.map(function (t) {
            if (t && t.element === 'kampagne') t.element = 'grafik';
            migrateTaskRarity(t);
            if (t && t.deckId && !getDeckById(t.deckId)) t.deckId = '';
            if (t && !t.deckId) t.deckId = '';
            return t;
          });
          try {
            var rawStaged = localStorage.getItem(STAGED_DISCARD_KEY);
            if (rawStaged) {
              var parsedStaged = JSON.parse(rawStaged);
              if (Array.isArray(parsedStaged)) {
                state.stagedDiscardIds = parsedStaged.filter(function (id) {
                  return state.tasks.some(function (t) { return t.id === id && t.status === 'open'; }) || isEnergyIdInAccount(id);
                });
              }
            }
            var rawGridOrder = localStorage.getItem(GRID_ORDER_KEY);
            if (rawGridOrder) {
              var parsedGridOrder = JSON.parse(rawGridOrder);
              if (Array.isArray(parsedGridOrder)) {
                state.gridOrder = parsedGridOrder.filter(function (id) { return typeof id === 'string' && id; });
              }
            }
          } catch (e2) {
            // Ignorieren
          }
          ensureCustomPalettes();
          return;
        }
      }
    } catch (e) {
      // Fallback
    }
    state.tasks = createStarterDeck();
    if (window.CUECARDS_DEMO_PRESET && Array.isArray(window.CUECARDS_DEMO_PRESET.gridOrder)) {
      state.gridOrder = window.CUECARDS_DEMO_PRESET.gridOrder.slice();
    }
    saveState();
  }

  function saveState() {
    if (!isDemoPreviewMode) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
        localStorage.setItem(STAGED_DISCARD_KEY, JSON.stringify(state.stagedDiscardIds || []));
        localStorage.setItem(GRID_ORDER_KEY, JSON.stringify(state.gridOrder || []));
      } catch (e) {
        // Storage voll ignorieren
      }
    }
    scheduleHistoryCommit();
    if (!isDemoPreviewMode && !isApplyingCloudSnapshot && window.BreuerCloud) {
      window.BreuerCloud.schedulePush();
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCardDate(ts) {
    var d = ts ? new Date(ts) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var day = String(d.getDate()).padStart(2, '0');
    var mon = String(d.getMonth() + 1).padStart(2, '0');
    return day + '.' + mon + '.' + d.getFullYear();
  }

  // Bild per Canvas skalieren & räumliche Farbpalette direkt extrahieren
  function processImageFile(file, callback) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) return;

    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var maxDim = 900;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        var scale = Math.min(1, maxDim / Math.max(w, h));
        var tw = Math.max(1, Math.round(w * scale));
        var th = Math.max(1, Math.round(h * scale));

        var canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, tw, th);

        var palette = null;
        try {
          var imgData = ctx.getImageData(0, 0, tw, th);
          palette = Engine.computePaletteFromPixels(imgData.data, tw, th);
        } catch (e) {
          palette = null;
        }

        var outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        var dataUrl = outType === 'image/png'
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.86);

        if (dataUrl.length > 450000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        }
        callback(dataUrl, palette);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function setForgeDrawerOpen(open) {
    var next = !!open;
    if (elForgeModalStage) elForgeModalStage.classList.toggle('is-crop-open', next);
    if (elForgeDrawerToggleBtn) {
      elForgeDrawerToggleBtn.classList.toggle('is-active', next);
      elForgeDrawerToggleBtn.setAttribute('aria-expanded', String(next));
    }
    if (elForgeDrawer) {
      elForgeDrawer.setAttribute('aria-hidden', String(!next));
    }
  }

  function syncForgeCropUi() {
    var hasImg = !!state.pendingImageData;
    if (elForgeCropControls) elForgeCropControls.classList.toggle('is-disabled', !hasImg);
    if (elForgeCropEmptyHint) elForgeCropEmptyHint.hidden = hasImg;
    if (elForgeClearImgDrawerBtn) elForgeClearImgDrawerBtn.hidden = !hasImg;
    if (elForgeZoomSlider) elForgeZoomSlider.disabled = !hasImg;
    if (elForgePanXSlider) elForgePanXSlider.disabled = !hasImg;
    if (elForgePanYSlider) elForgePanYSlider.disabled = !hasImg;
    if (elForgeCropResetBtn) elForgeCropResetBtn.disabled = !hasImg;
    if (elForgeFitBtn) {
      elForgeFitBtn.disabled = !hasImg;
      elForgeFitBtn.textContent = state.pendingImageFit === 'contain' ? '⤢ Ganzes Motiv' : '⤢ Füllen';
    }
    var z = state.pendingImageZoom || 1;
    var x = state.pendingImageOffsetX || 0;
    var y = state.pendingImageOffsetY || 0;
    if (elForgeZoomSlider) {
      elForgeZoomSlider.value = String(z);
      updateSkbRangeFill(elForgeZoomSlider);
    }
    if (elForgeZoomVal) elForgeZoomVal.textContent = z.toFixed(2).replace(/0$/, '') + 'x';
    if (elForgePanXSlider) {
      elForgePanXSlider.value = String(x);
      updateSkbRangeFill(elForgePanXSlider);
    }
    if (elForgePanXVal) elForgePanXVal.textContent = x + '%';
    if (elForgePanYSlider) {
      elForgePanYSlider.value = String(y);
      updateSkbRangeFill(elForgePanYSlider);
    }
    if (elForgePanYVal) elForgePanYVal.textContent = y + '%';
    if (elForgePreviewSlot) {
      var previewCard = elForgePreviewSlot.querySelector('.poke-card');
      if (previewCard) {
        previewCard.style.setProperty('--img-zoom', String(z));
        previewCard.style.setProperty('--img-x', x + '%');
        previewCard.style.setProperty('--img-y', y + '%');
      }
    }
  }

  function syncForgeImageChipUi() {
    var pickLabel = elPickImgBtn ? (elPickImgBtn.querySelector('.deck-bar-img-label') || elPickImgBtn.querySelector('span')) : null;
    if (state.pendingImageData) {
      if (elPreviewThumb) elPreviewThumb.src = state.pendingImageData;
      if (elPreviewChip) elPreviewChip.hidden = false;
      if (pickLabel) pickLabel.textContent = 'Ändern';
    } else {
      if (elPreviewThumb) elPreviewThumb.src = '';
      if (elPreviewChip) elPreviewChip.hidden = true;
      if (pickLabel) pickLabel.textContent = 'Bild';
      if (elTaskImgInput) elTaskImgInput.value = '';
    }
  }

  function setPendingImage(dataUrl, palette) {
    state.pendingImageData = dataUrl || null;
    state.pendingImagePalette = palette || null;
    state.pendingImageFit = 'cover';
    state.pendingImageZoom = 1;
    state.pendingImageOffsetX = 0;
    state.pendingImageOffsetY = 0;
    syncForgeImageChipUi();
    if (typeof renderForgePreview === 'function') {
      renderForgePreview();
    }
    syncForgeCropUi();
  }

  function getRemainingHp(task) {
    if (task.status === 'done') return 0;
    var totalMoves = task.moves.length || 1;
    var doneCount = task.moves.filter(function (m) { return m.done; }).length;
    var ratio = (totalMoves - doneCount) / totalMoves;
    return Math.max(0, Math.round(task.hp * ratio));
  }

  function buildForgeDraftCard() {
    var draft = Engine.createManualTaskCard({
      title: (elInputTitle ? elInputTitle.value.trim() : '') || 'Deine Aufgabe',
      summary: '',
      element: state.forgeElement,
      rarity: elOverride ? elOverride.value : '1',
      moves: state.forgeSubtasks,
      folderPath: elInputFolder ? elInputFolder.value.trim() : '',
      deckId: elForgeDeckSelect ? elForgeDeckSelect.value : getDefaultDeckId(),
      imageData: state.pendingImageData,
      imageFit: state.pendingImageFit || 'cover',
      imageZoom: state.pendingImageZoom,
      imageOffsetX: state.pendingImageOffsetX,
      imageOffsetY: state.pendingImageOffsetY,
      palette: state.pendingImagePalette
    });
    draft.dueDate = elInputDueDate ? (elInputDueDate.value || '') : '';
    if (state.editingTaskId) {
      var origTask = state.tasks.find(function (t) { return t.id === state.editingTaskId; });
      if (origTask) {
        draft.createdAt = origTask.createdAt;
        draft.status = origTask.status;
        draft.doubleXp = !!origTask.doubleXp;
        var doneMap = {};
        (origTask.moves || []).forEach(function (om) {
          if (om && om.id) doneMap[om.id] = !!om.done;
        });
        for (var i = 0; i < draft.moves.length; i++) {
          var srcSub = state.forgeSubtasks[i];
          if (srcSub && srcSub.id && doneMap[srcSub.id]) {
            draft.moves[i].done = true;
          }
        }
      }
    }
    return draft;
  }

  function renderForgePreview() {
    if (!elForgePreviewSlot) return;
    var draft = buildForgeDraftCard();
    var previewCard = mountScaledCardInSlot(elForgePreviewSlot, buildCardMarkup(draft));
    if (previewCard) {
      syncCardClipVars(previewCard);
      attachSimeySpring(previewCard, 4.2);
    }
  }

  var MAX_SUBTASKS = 3;

  function isSubtaskFilled(st) {
    return !!(st && ((st.title || '').trim() || (st.desc || '').trim()));
  }

  function appendForgeSubtaskRow(idx, st) {
    if (!elForgeSubtasksList) return;
    var rowEl = document.createElement('div');
    rowEl.className = 'forge-subtask-row';
    rowEl.setAttribute('data-sub-idx', String(idx));
    rowEl.innerHTML =
      '<input type="text" class="subtask-title-input" placeholder="Unterpunkt ' + (idx + 1) + ' (Titel)..." maxlength="48" value="' + escapeHtml(st.title || '') + '" />' +
      '<input type="text" class="subtask-desc-input" placeholder="Beschreibung (optional)..." maxlength="72" value="' + escapeHtml(st.desc || '') + '" />';

    var tInp = rowEl.querySelector('.subtask-title-input');
    var dInp = rowEl.querySelector('.subtask-desc-input');

    function syncForgeSubtaskRows() {
      var list = state.forgeSubtasks;
      while (
        list.length > 1 &&
        !isSubtaskFilled(list[list.length - 1]) &&
        !isSubtaskFilled(list[list.length - 2])
      ) {
        list.pop();
        if (elForgeSubtasksList.lastElementChild) {
          elForgeSubtasksList.removeChild(elForgeSubtasksList.lastElementChild);
        }
      }
      if (list.length < MAX_SUBTASKS && isSubtaskFilled(list[list.length - 1])) {
        var nextIdx = list.length;
        var nextSub = { title: '', desc: '', power: 30 };
        list.push(nextSub);
        appendForgeSubtaskRow(nextIdx, nextSub);
      }
    }

    if (tInp) {
      tInp.addEventListener('input', function () {
        state.forgeSubtasks[idx].title = tInp.value;
        syncForgeSubtaskRows();
        renderForgePreview();
      });
    }
    if (dInp) {
      dInp.addEventListener('input', function () {
        state.forgeSubtasks[idx].desc = dInp.value;
        syncForgeSubtaskRows();
        renderForgePreview();
      });
    }

    elForgeSubtasksList.appendChild(rowEl);
  }

  function renderForgeSubtasks() {
    if (!elForgeSubtasksList) return;
    elForgeSubtasksList.innerHTML = '';
    for (var i = 0; i < state.forgeSubtasks.length; i++) {
      appendForgeSubtaskRow(i, state.forgeSubtasks[i]);
    }
  }

  function showToast(message, isLevelUp) {
    void message;
    void isLevelUp;
    return;
  }

  function handleXpGain(amount, label) {
    if (!state.account || amount <= 0) return;
    var res = Progression.awardXp(state.account, amount);
    updateHeaderStats();
    if (label) {
      showToast(label, false);
    }
    if (res.leveledUp) {
      burstSparkles();
      showToast('🎉 Level Up! Lv. ' + res.newLevel + ' — +1 Bonus-Item freigeschaltet!', true);
    }
  }

  function syncActiveDeckWorkspace(openCount, doneCount, todayMeta) {
    applyUiDeckAccentVars();
    var selectedDeckForBar = (state.filterStatus !== 'archive' && state.filterStatus !== 'all' && state.activeDeckId && state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned')
      ? getDeckById(state.activeDeckId)
      : null;
    if (elProjectDeckBar) {
      if (selectedDeckForBar && selectedDeckForBar.color) {
        elProjectDeckBar.style.setProperty('--deck-bar-accent', selectedDeckForBar.color);
      } else {
        elProjectDeckBar.style.removeProperty('--deck-bar-accent');
      }
    }
    if (state.filterStatus === 'archive') {
      var archCnt = getArchivedDecks().length;
      if (elDeckWorkspace) {
        elDeckWorkspace.style.setProperty('--active-deck-color', '#cf181e');
      }
      document.documentElement.style.setProperty('--active-deck-color', '#cf181e');
      if (elActiveDeckTitle) {
        elActiveDeckTitle.textContent = 'Deck-Archiv';
      }
      if (elActiveDeckStats) {
        elActiveDeckStats.textContent = archCnt + (archCnt === 1 ? ' archiviertes Deck' : ' archivierte Decks') + ' · Nach oben ziehen zum Wiederherstellen';
      }
      if (elActiveDeckFolderBtn) {
        elActiveDeckFolderBtn.hidden = true;
      }
      return;
    }
    if (state.filterStatus === 'today') {
      if (elDeckWorkspace) {
        elDeckWorkspace.style.setProperty('--active-deck-color', '#CD1719');
      }
      document.documentElement.style.setProperty('--active-deck-color', '#CD1719');
      if (elActiveDeckTitle) {
        elActiveDeckTitle.textContent = 'Tagesfokus · Heute';
      }
      if (elActiveDeckStats) {
        elActiveDeckStats.textContent = (todayMeta ? todayMeta.dueCount : 0) + ' fällig · ' + (todayMeta ? todayMeta.waterCount : 0) + ' Wasser';
      }
      if (elActiveDeckFolderBtn) {
        elActiveDeckFolderBtn.hidden = true;
      }
      return;
    }
    if (state.filterStatus === 'all') {
      if (elDeckWorkspace) {
        elDeckWorkspace.style.setProperty('--active-deck-color', '#1d1d1b');
      }
      document.documentElement.style.setProperty('--active-deck-color', '#1d1d1b');
      if (elActiveDeckTitle) {
        elActiveDeckTitle.textContent = 'Alle Karten';
      }
      if (elActiveDeckStats) {
        elActiveDeckStats.textContent = (todayMeta ? todayMeta.allOpenCount : openCount) + ' offen · ' + (todayMeta ? todayMeta.allDoneCount : doneCount) + ' erledigt';
      }
      if (elActiveDeckFolderBtn) {
        elActiveDeckFolderBtn.hidden = true;
      }
      return;
    }
    var isUnassigned = state.activeDeckId === 'unassigned';
    var activeDeck = (!isUnassigned && state.activeDeckId !== 'all') ? getDeckById(state.activeDeckId) : null;
    var color = isUnassigned ? '#64748b' : (activeDeck ? (activeDeck.color || '#CD1719') : '#282727');
    if (elDeckWorkspace) {
      elDeckWorkspace.style.setProperty('--active-deck-color', color);
    }
    document.documentElement.style.setProperty('--active-deck-color', color);
    if (elActiveDeckTitle) {
      elActiveDeckTitle.textContent = isUnassigned ? 'Ohne Deck' : (activeDeck ? activeDeck.name : 'Alle Karten');
    }
    if (elActiveDeckStats) {
      elActiveDeckStats.textContent = openCount + ' offen · ' + doneCount + ' erledigt';
    }
    if (elActiveDeckFolderBtn) {
      var hasFolder = !!(activeDeck && activeDeck.folderPath && activeDeck.folderPath.trim());
      elActiveDeckFolderBtn.hidden = !hasFolder;
    }
  }

  function isEnergyIdInAccount(id) {
    return !!(state.account && Array.isArray(state.account.energyInventory) &&
      state.account.energyInventory.some(function (en) { return en.id === id; }));
  }

  function updateHeaderStats() {
    state.stagedDiscardIds = (state.stagedDiscardIds || []).filter(function (id) {
      return state.tasks.some(function (t) { return t.id === id && t.status === 'open'; }) || isEnergyIdInAccount(id);
    });

    var deckTasks = getTasksInActiveDeck();
    var allActiveDecksTasks = getTasksInActiveDecks();
    var allOpenCount = allActiveDecksTasks.filter(function (t) { return t.status === 'open'; }).length;
    var allDoneCount = allActiveDecksTasks.length - allOpenCount;
    var openCount = deckTasks.filter(function (t) { return t.status === 'open'; }).length;
    var doneTasks = deckTasks.filter(function (t) { return t.status === 'done'; });
    var rareCount = deckTasks.filter(function (t) { return t.rarity >= 3; }).length;
    var todayDueCount = state.tasks.filter(function (t) {
      return isTaskDueTodayOrOverdue(t) && state.stagedDiscardIds.indexOf(t.id) === -1;
    }).length;
    var openWaterCount = (state.account && Array.isArray(state.account.energyInventory))
      ? state.account.energyInventory.filter(function (en) {
          return state.stagedDiscardIds.indexOf(en.id) === -1;
        }).length
      : 0;

    if (elCountOpen) elCountOpen.textContent = String(openCount);
    if (elCountDone) elCountDone.textContent = String(doneTasks.length);
    if (elCountRare) elCountRare.textContent = String(rareCount);

    elBadgeOpen.textContent = String(openCount);
    if (elBadgeToday) elBadgeToday.textContent = String(todayDueCount + openWaterCount);
    elBadgeDone.textContent = String(doneTasks.length);
    elBadgeAll.textContent = String(allActiveDecksTasks.length);
    var archDecksCount = getArchivedDecks().length;
    if (elArchiveStrap) {
      var isArchOpen = state.filterStatus === 'archive';
      elArchiveStrap.classList.toggle('is-open', isArchOpen);
      elArchiveStrap.setAttribute('aria-pressed', isArchOpen ? 'true' : 'false');
      elArchiveStrap.title = isArchOpen
        ? 'Deck-Archiv schließen (' + archDecksCount + (archDecksCount === 1 ? ' Deck' : ' Decks') + ')'
        : 'Deck-Archiv öffnen (' + archDecksCount + (archDecksCount === 1 ? ' Deck' : ' Decks') + ' · Decks hierher ziehen)';
    }
    syncActiveDeckWorkspace(openCount, doneTasks.length, {
      dueCount: todayDueCount,
      waterCount: openWaterCount,
      allOpenCount: allOpenCount,
      allDoneCount: allDoneCount
    });

    var isRestoreMode = state.filterStatus === 'done';
    var stagedCount = state.stagedDiscardIds.length;
    if (elDiscardCount) {
      elDiscardCount.hidden = isRestoreMode;
      if (!isRestoreMode) elDiscardCount.textContent = String(stagedCount);
    }
    if (elCommitDiscardBtn) {
      elCommitDiscardBtn.hidden = isRestoreMode;
      elCommitDiscardBtn.disabled = stagedCount === 0;
      elCommitDiscardBtn.textContent = 'Ablegen';
    }
    if (elDiscardDock) {
      elDiscardDock.classList.toggle('has-cards', !isRestoreMode && stagedCount > 0);
      elDiscardDock.classList.toggle('is-restore-mode', isRestoreMode);
    }
    if (elDiscardIcon) {
      elDiscardIcon.innerHTML = isRestoreMode
        ? '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"></polyline><path d="M20 20v-7a4 4 0 0 0-4-4H4"></path></svg>'
        : '📥';
    }
    if (elDiscardTitle) {
      elDiscardTitle.textContent = isRestoreMode ? 'Wiederherstellen' : 'Ablagestapel';
    }
    if (elDiscardSub) {
      elDiscardSub.textContent = isRestoreMode ? 'Hierher ziehen → Aktives Deck' : 'Hierher ziehen → Binder';
    }
    if (elDiscardBtn) {
      elDiscardBtn.title = isRestoreMode
        ? 'Karten hierher ziehen, um sie wiederherzustellen (Klick öffnet Aktives Deck)'
        : 'Karten hierher ziehen & mit „Ablegen“ in den Binder senden (Klick öffnet Binder)';
    }

    if (!state.account) return;
    var lvlInfo = Progression.getLevelInfo(state.account.xp);

    renderAvatarInto(elPlayerAvatar, state.account);
    if (elPlayerName) elPlayerName.textContent = state.account.name;
    elPlayerLevel.textContent = 'Lv. ' + lvlInfo.level;
    elPlayerXpText.textContent = lvlInfo.xpInLevel + ' / ' + lvlInfo.xpForNext + ' XP';
    elPlayerXpFill.style.width = lvlInfo.pct + '%';

    if (elPlayerStreak) {
      elPlayerStreak.textContent = (state.account.streakShield ? '🛡 ' : '🔥 ') + state.account.streak + 'd';
      elPlayerStreak.classList.toggle('has-shield', !!state.account.streakShield);
    }

    var packCount = state.account.packsAvailable || 0;
    if (elBagEdgeDot) {
      elBagEdgeDot.hidden = packCount <= 0;
    }
  }

  function buildCardMarkup(task) {
    var elMeta = Engine.ELEMENTS[task.element] || Engine.ELEMENTS.orga;
    var rMeta = Engine.RARITIES[task.rarity] || Engine.RARITIES[1];
    var remHp = getRemainingHp(task);
    var isFullart = !!rMeta.fullart;

    var isDefault = !task.imageData;
    var imgSrc = isDefault ? DEFAULT_IMG_SRC : task.imageData;
    var fitClass = isDefault
      ? 'is-default-img'
      : 'is-custom-img ' + (task.imageFit === 'contain' ? 'fit-contain' : 'fit-cover');

    // Einheitliche SKB-Rot-Palette für alle Karten passend zum Bild-1-Look
    var pal = Engine.DEFAULT_SKB_PALETTE;
    var motifTheme = 'dark';

    var abilityHtml = '';

    var movesHtml = '<div class="moves-list">' +
      task.moves.map(function (m) {
        return (
          '<div class="move-row ' + (m.done ? 'is-done' : '') + '" data-move-id="' + escapeHtml(m.id) + '">' +
            '<div class="move-left">' +
              '<button type="button" class="move-check-btn" title="Teilschritt abhaken" aria-label="Teilschritt abhaken">' +
                (m.done ? '✓' : '') +
              '</button>' +
              '<div class="move-copy">' +
                '<span class="move-title">' + escapeHtml(m.title) + '</span>' +
                '<span class="move-desc">' + escapeHtml(m.desc) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('') +
    '</div>';

    var redOverlayHtml = !isDefault
      ? '<div class="skb-red-overlay" aria-hidden="true"></div>'
      : '';

    var defaultLogoHtml = '';
    if (isDefault) {
      if (task.rarity <= 2) {
        defaultLogoHtml =
          '<div class="skb-logo-stage is-low-rarity">' +
            '<div class="skb-logo-box">' +
              '<img class="skb-logo-img" src="assets/logo-white.png" alt="SKB" />' +
            '</div>' +
          '</div>';
      } else {
        defaultLogoHtml =
          '<div class="skb-logo-stage is-rare-logo">' +
            '<div class="skb-glitter-logo-wrap">' +
              '<img class="skb-logo-img skb-logo-base-white" src="assets/logo-white.png" alt="SKB" />' +
              '<img class="skb-logo-img skb-logo-color-hover" src="assets/logo-color.png" alt="" aria-hidden="true" />' +
              '<div class="skb-logo-holo" aria-hidden="true"></div>' +
              '<div class="skb-logo-sparkles" aria-hidden="true"></div>' +
            '</div>' +
          '</div>';
      }
    }

    var fullBgHtml = isFullart
      ? '<div class="fullart-bg-layer">' +
          (isDefault
            ? defaultLogoHtml
            : '<img class="fullart-img ' + fitClass + '" src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(task.title) + '" />' + redOverlayHtml) +
        '</div>'
      : '';

    var customBwHtml = (!isFullart && !isDefault)
      ? '<div class="custom-bw-continuation" aria-hidden="true">' +
          '<img class="custom-bw-img ' + (task.imageFit === 'contain' ? 'fit-contain' : 'fit-cover') + '" src="' + escapeHtml(imgSrc) + '" alt="" />' +
        '</div>'
      : '';

    var topArtClipHtml = !isFullart
      ? '<div class="card-art-clip">' +
          '<div class="card-art-unskew">' +
            (isDefault
              ? defaultLogoHtml
              : '<img class="card-art-img ' + fitClass + '" src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(task.title) + '" />' + redOverlayHtml) +
          '</div>' +
        '</div>'
      : '';

    var doubleXpBadgeHtml = (task.doubleXp && task.status !== 'done')
      ? '<span class="double-xp-badge" title="Münzamulett aktiv: Doppelte XP beim Abschluss">🪙 2× XP</span>'
      : '';

    var topLeftTagHtml = isFullart
      ? '<div class="fullart-top-banner"><h3 class="banner-title-text" title="' + escapeHtml(task.title) + '">' + escapeHtml(task.title) + '</h3></div>'
      : '';

    var artZoneHtml =
      '<div class="card-art-zone">' +
        '<div class="art-top-bar">' +
          topLeftTagHtml +
          doubleXpBadgeHtml +
          '<span class="kp-pill is-icon-only" title="' + escapeHtml(elMeta.label) + '"><img class="card-type-orb" src="' + escapeHtml(elMeta.iconImg || 'assets/types/orga.png') + '" alt="' + escapeHtml(elMeta.label) + '" /></span>' +
        '</div>' +
      '</div>';

    var bannerHtml = isFullart
      ? ''
      : '<div class="title-banner-wrap">' +
          '<div class="title-banner">' +
            '<h3 class="banner-title-text" title="' + escapeHtml(task.title) + '">' + escapeHtml(task.title) + '</h3>' +
          '</div>' +
        '</div>';

    var skbFoilHtml =
      '<div class="skb-reverse-foil" aria-hidden="true">' +
        '<div class="skb-foil-cells"></div>' +
        '<div class="skb-foil-lines"></div>' +
      '</div>';

    var dueBadgeHtml = buildDueBadgeHtml(task);
    var footerHtml =
      '<footer class="card-footer">' +
        '<div class="footer-stats">' +
          (dueBadgeHtml || '<span class="card-created-date">' + formatCardDate(task.createdAt) + '</span>') +
        '</div>' +
        '<span class="rarity-stars" title="' + escapeHtml('Aufwand ' + rMeta.level + ' · ' + rMeta.name) + '">' + rMeta.symbol + ' Aufwand ' + rMeta.level + '</span>' +
      '</footer>';

    var doneBanner = task.status === 'done'
      ? '<div class="done-ribbon">ERLEDIGT</div>'
      : '';

    var fullartClass = isFullart ? ' is-fullart' : '';
    var zoomVal = typeof task.imageZoom === 'number' ? task.imageZoom : 1;
    var offX = typeof task.imageOffsetX === 'number' ? task.imageOffsetX : 0;
    var offY = typeof task.imageOffsetY === 'number' ? task.imageOffsetY : 0;
    var inlineVars =
      (task.cosmosOffset ? '--cosmosbg:' + task.cosmosOffset + ';' : '') +
      '--img-zoom:' + zoomVal + ';' +
      '--img-x:' + offX + '%;' +
      '--img-y:' + offY + '%;' +
      '--motif-bg-top:' + pal.bgTop + ';' +
      '--motif-bg-mid:' + pal.bgMid + ';' +
      '--motif-bg-bot:' + pal.bgBot + ';' +
      '--motif-edge-a:' + pal.edgeA + ';' +
      '--motif-edge-b:' + pal.edgeB + ';' +
      '--motif-accent:' + pal.accent + ';' +
      '--motif-glow:' + pal.glow + ';' +
      '--motif-frame-tint:' + pal.frameTint + ';';

    return (
      '<article class="poke-card rarity-' + task.rarity + fullartClass + '"' +
      ' style="' + inlineVars + '"' +
      ' data-task-id="' + escapeHtml(task.id) + '"' +
      ' data-element="' + escapeHtml(task.element) + '"' +
      ' data-motif-theme="' + motifTheme + '"' +
      ' data-rarity-level="' + task.rarity + '"' +
      ' data-rarity="' + escapeHtml(rMeta.key) + '">' +
        '<div class="card__rotator">' +
          '<div class="card__front">' +
            '<div class="card-frame">' +
              doneBanner +
              '<div class="card-inner">' +
                customBwHtml +
                fullBgHtml +
                skbFoilHtml +
                topArtClipHtml +
                artZoneHtml +
                bannerHtml +
                '<div class="lower-body">' +
                  '<div class="lower-content">' +
                    '<p class="summary-line">' + escapeHtml(task.summary) + '</p>' +
                    abilityHtml +
                    movesHtml +
                    footerHtml +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="card__shine"></div>' +
            '<div class="card__glare"></div>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function buildWaterEnergyCardMarkup(energyId) {
    var pal = Engine.DEFAULT_SKB_PALETTE;
    var inlineVars =
      '--motif-bg-top:' + pal.bgTop + ';' +
      '--motif-bg-mid:' + pal.bgMid + ';' +
      '--motif-bg-bot:' + pal.bgBot + ';' +
      '--motif-edge-a:' + pal.edgeA + ';' +
      '--motif-edge-b:' + pal.edgeB + ';' +
      '--motif-accent:' + pal.accent + ';' +
      '--motif-glow:' + pal.glow + ';' +
      '--motif-frame-tint:' + pal.frameTint + ';';

    var idAttr = energyId ? ' data-energy-id="' + escapeHtml(energyId) + '"' : '';

    return (
      '<article class="poke-card is-fullart is-energy-card"' +
      idAttr +
      ' style="' + inlineVars + '"' +
      ' data-rarity="common"' +
      ' data-element="orga">' +
        '<div class="card__rotator">' +
          '<div class="card__front">' +
            '<div class="card-frame">' +
              '<div class="card-inner">' +
                '<div class="energy-card-bg" aria-hidden="true">' +
                  '<div class="energy-water-pattern"></div>' +
                  '<div class="energy-bottle-stage">' +
                    '<div class="energy-bottle-wrap">' +
                      '<img class="energy-bottle-img" src="assets/kastell-wasser.png" alt="Kastell Wasser" />' +
                      '<div class="energy-bottle-uv"></div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="card__shine"></div>' +
            '<div class="card__glare"></div>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderBottleIcons() {
    if (!state.account) return;
    var drunk = Array.isArray(state.account.bottlesDrunk) ? state.account.bottlesDrunk : [false, false, false];
    if (elHydrationBottles) {
      elHydrationBottles.querySelectorAll('.bottle-slot-btn').forEach(function (btn) {
        var idx = parseInt(btn.getAttribute('data-bottle-idx'), 10);
        var isEmpty = !!drunk[idx];
        btn.classList.toggle('is-empty', isEmpty);
        btn.setAttribute('aria-pressed', String(isEmpty));
        btn.title = isEmpty
          ? 'Flasche ' + (idx + 1) + ' heute schon geleert ✓'
          : 'Flasche ' + (idx + 1) + ' als leer markieren (+35% Wasser · +' + (idx === 2 ? 40 : 25) + ' XP)';
      });
    }
    if (elDockBottleBtn) {
      var nextIdx = drunk.indexOf(false);
      var allDone = nextIdx === -1;
      elDockBottleBtn.classList.toggle('is-all-done', allDone);
      elDockBottleBtn.title = allDone
        ? 'Alle 3 Tages-Flaschen heute geleert ✓'
        : 'Flasche ' + (nextIdx + 1) + '/3 als leer markieren (+35% Wasser · +' + (nextIdx === 2 ? 40 : 25) + ' XP)';
    }
  }

  function updateHydrationUi() {
    if (!state.account || !elHydrationFill || !elHydrationPct || !elHydrationWidget) return;
    var pct = Progression.getCurrentHydration(state.account);
    elHydrationFill.style.width = pct + '%';
    elHydrationPct.textContent = pct + '%';
    elHydrationWidget.classList.toggle('is-low', pct <= 25);
    renderBottleIcons();
  }

  var energyPopLeaveTimer = null;

  function hideEnergyCardPop(immediate) {
    if (energyPopTimer) {
      clearTimeout(energyPopTimer);
      energyPopTimer = null;
    }
    if (energyPopLeaveTimer) {
      clearTimeout(energyPopLeaveTimer);
      energyPopLeaveTimer = null;
    }
    if (!elEnergyPopOverlay || elEnergyPopOverlay.hidden) return;
    if (immediate) {
      elEnergyPopOverlay.classList.remove('is-leaving');
      elEnergyPopOverlay.hidden = true;
      return;
    }
    if (elEnergyPopOverlay.classList.contains('is-leaving')) return;
    elEnergyPopOverlay.classList.add('is-leaving');
    energyPopLeaveTimer = setTimeout(function () {
      elEnergyPopOverlay.classList.remove('is-leaving');
      elEnergyPopOverlay.hidden = true;
      energyPopLeaveTimer = null;
    }, 310);
  }

  var CARD_BASE_WIDTH = 230;

  function getGridCardBaseWidth() {
    return CARD_BASE_WIDTH;
  }

  function syncCardScale(cardEl) {
    if (!cardEl) return;
    if (cardEl.closest('.deckbox-fan-card-scale, .archive-fan-card')) {
      cardEl.style.removeProperty('--s');
      return;
    }
    var w = cardEl.offsetWidth;
    if (!w || w <= 0) return;
    var scale = clamp(w / CARD_BASE_WIDTH, 0.28, 2.5);
    cardEl.style.setProperty('--s', scale.toFixed(4));
  }

  function syncAllCardScales() {
    document.querySelectorAll('.poke-card').forEach(syncCardScale);
  }

  function applyProportionalCardScale(slotEl) {
    if (!slotEl) return;
    var card = slotEl.querySelector('.poke-card');
    if (!card) return;
    var targetW = slotEl.clientWidth || card.offsetWidth || 360;
    var scale = clamp(targetW / CARD_BASE_WIDTH, 0.28, 2.5);
    card.style.setProperty('--s', scale.toFixed(4));
  }

  function mountScaledCardInSlot(slotEl, cardHtml) {
    if (!slotEl) return null;
    slotEl.innerHTML = cardHtml;
    applyProportionalCardScale(slotEl);
    return slotEl.querySelector('.poke-card');
  }

  function triggerEnergyCardPop(rewardTitle, noteText) {
    if (!elEnergyPopOverlay || !elEnergyPopCardSlot || !elEnergyPopReward) return;
    hideEnergyCardPop(true);
    elEnergyPopReward.textContent = rewardTitle;
    if (elEnergyPopNote && noteText) {
      elEnergyPopNote.textContent = noteText;
    }
    elEnergyPopOverlay.classList.remove('is-leaving');
    elEnergyPopOverlay.hidden = false;
    var popCard = mountScaledCardInSlot(elEnergyPopCardSlot, buildWaterEnergyCardMarkup());
    if (popCard) {
      syncCardClipVars(popCard);
      attachSimeySpring(popCard, 3.8);
    }
    burstSparkles(elHydrationWidget || elEnergyPopOverlay);
  }

  function openEnergyShowcase() {
    if (inspectorLeaveTimer) {
      clearTimeout(inspectorLeaveTimer);
      inspectorLeaveTimer = null;
    }
    state.selectedTaskId = null;
    if (elViewOpenFolderBtn) elViewOpenFolderBtn.hidden = true;
    if (elModal) {
      elModal.classList.remove('is-leaving');
      elModal.classList.add('is-view-only');
      elModal.hidden = false;
    }
    if (elModalSlot) {
      var bigCard = mountScaledCardInSlot(elModalSlot, buildWaterEnergyCardMarkup());
      if (bigCard) {
        syncCardClipVars(bigCard);
        attachSimeySpring(bigCard, 3.8);
      }
    }
  }

  function syncCardClipVars(cardEl) {
    // Bild-1-Geometrie nutzt feste Polygon-Prozentwerte direkt in simey-holo.css
    void cardEl;
  }

  function attachSimeySpring(cardEl, divisor) {
    var restOpacity = 0;
    var stiffness = 0.14;
    var damping = 0.38;
    var isDeckbox = cardEl.classList.contains('deckbox-card');
    var isCommon = cardEl.getAttribute('data-rarity') === 'common';
    var rectHost = isDeckbox ? cardEl : (cardEl.parentElement || cardEl);
    var cachedRect = null;

    var cur = { rx: 0, ry: 0, gx: 50, gy: 50, go: restOpacity, bx: 50, by: 50 };
    var vel = { rx: 0, ry: 0, gx: 0, gy: 0, go: 0, bx: 0, by: 0 };
    var target = { rx: 0, ry: 0, gx: 50, gy: 50, go: restOpacity, bx: 50, by: 50 };
    var rafId = null;

    function applyCss() {
      cardEl.style.setProperty('--pointer-x', cur.gx.toFixed(1) + '%');
      cardEl.style.setProperty('--pointer-y', cur.gy.toFixed(1) + '%');
      cardEl.style.setProperty('--card-opacity', cur.go.toFixed(3));
      if (!isDeckbox) {
        cardEl.style.setProperty('--rotate-x', cur.rx.toFixed(2) + 'deg');
        cardEl.style.setProperty('--rotate-y', cur.ry.toFixed(2) + 'deg');
      }
      if (!isDeckbox && !isCommon) {
        var pFromCenter = clamp(Math.hypot(cur.gy - 50, cur.gx - 50) / 50, 0, 1);
        cardEl.style.setProperty('--pointer-from-center', pFromCenter.toFixed(3));
        cardEl.style.setProperty('--pointer-from-top', (cur.gy / 100).toFixed(3));
        cardEl.style.setProperty('--pointer-from-left', (cur.gx / 100).toFixed(3));
        cardEl.style.setProperty('--background-x', cur.bx.toFixed(2) + '%');
        cardEl.style.setProperty('--background-y', cur.by.toFixed(2) + '%');
      }
    }

    function step() {
      if (document.body.classList.contains('is-dragging-card')) {
        cur.rx = 0; cur.ry = 0; cur.gx = 50; cur.gy = 50; cur.go = restOpacity; cur.bx = 50; cur.by = 50;
        vel.rx = 0; vel.ry = 0; vel.gx = 0; vel.gy = 0; vel.go = 0; vel.bx = 0; vel.by = 0;
        applyCss();
        cardEl.classList.remove('interacting');
        cardEl.classList.remove('is-spring-active');
        rafId = null;
        cachedRect = null;
        return;
      }

      var keys = ['rx', 'ry', 'gx', 'gy', 'go', 'bx', 'by'];
      var moving = false;
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var force = (target[k] - cur[k]) * stiffness;
        vel[k] = (vel[k] + force) * (1 - damping);
        cur[k] += vel[k];
        var eps = k === 'go' ? 0.015 : 0.12;
        if (Math.abs(target[k] - cur[k]) > eps || Math.abs(vel[k]) > eps) {
          moving = true;
        }
      }
      if (moving) {
        applyCss();
        rafId = requestAnimationFrame(step);
      } else {
        for (var j = 0; j < keys.length; j++) {
          var key = keys[j];
          cur[key] = target[key];
          vel[key] = 0;
        }
        applyCss();
        rafId = null;
        if (!cardEl.classList.contains('interacting')) {
          cardEl.classList.remove('is-spring-active');
        }
      }
    }

    function ensureTick() {
      cardEl.classList.add('is-spring-active');
      if (!rafId) rafId = requestAnimationFrame(step);
    }

    function applyPointerCoords(clientX, clientY) {
      cardEl.classList.add('interacting');
      stiffness = 0.14;
      damping = 0.38;
      if (!cachedRect) cachedRect = rectHost.getBoundingClientRect();
      var rect = cachedRect;
      if (!rect || !rect.width || !rect.height) return;
      var px = clamp((100 / rect.width) * (clientX - rect.left), 0, 100);
      var py = clamp((100 / rect.height) * (clientY - rect.top), 0, 100);
      var cx = px - 50;
      var cy = py - 50;

      target.bx = adjust(px, 0, 100, 37, 63);
      target.by = adjust(py, 0, 100, 33, 67);
      target.rx = -(cx / divisor);
      target.ry = cy / divisor;
      target.gx = px;
      target.gy = py;
      target.go = 1;
      ensureTick();
    }

    function resetSpring() {
      cardEl.classList.remove('interacting');
      cachedRect = null;
      stiffness = 0.16;
      damping = 0.42;
      target.rx = 0;
      target.ry = 0;
      target.gx = 50;
      target.gy = 50;
      target.go = restOpacity;
      target.bx = 50;
      target.by = 50;
      ensureTick();
    }

    cardEl.addEventListener('pointerenter', function () {
      if (document.body.classList.contains('is-dragging-card')) return;
      cachedRect = rectHost.getBoundingClientRect();
    });

    cardEl.addEventListener('pointermove', function (e) {
      if (document.body.classList.contains('is-dragging-card')) return;
      applyPointerCoords(e.clientX, e.clientY);
    });

    cardEl.addEventListener('pointerleave', resetSpring);

    if (!isDeckbox && cardEl.closest('.inspector-card-slot, .energy-pop-card-slot, .forge-preview-slot')) {
      cardEl.addEventListener('touchstart', function (ev) {
        if (document.body.classList.contains('is-dragging-card')) return;
        if (!ev.touches || !ev.touches[0]) return;
        cachedRect = rectHost.getBoundingClientRect();
        applyPointerCoords(ev.touches[0].clientX, ev.touches[0].clientY);
      }, { passive: true });

      cardEl.addEventListener('touchmove', function (ev) {
        if (document.body.classList.contains('is-dragging-card')) return;
        if (!ev.touches || !ev.touches[0]) return;
        ev.preventDefault();
        applyPointerCoords(ev.touches[0].clientX, ev.touches[0].clientY);
      }, { passive: false });

      cardEl.addEventListener('touchend', resetSpring, { passive: true });
      cardEl.addEventListener('touchcancel', resetSpring, { passive: true });
    }
  }

  function isTaskDueTodayOrOverdue(task) {
    if (!task || task.status !== 'open' || !task.dueDate || typeof task.dueDate !== 'string') return false;
    var deck = task.deckId ? getDeckById(task.deckId) : null;
    if (deck && deck.archived) return false;
    var parts = task.dueDate.split('-');
    if (parts.length !== 3) return false;
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (!y || !m || !d) return false;
    var due = new Date(y, m - 1, d);
    if (isNaN(due.getTime())) return false;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return due.getTime() <= today.getTime();
  }

  function buildDueBadgeHtml(task) {
    if (!task || !task.dueDate || typeof task.dueDate !== 'string') return '';
    var parts = task.dueDate.split('-');
    if (parts.length !== 3) return '';
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (!y || !m || !d) return '';
    var due = new Date(y, m - 1, d);
    if (isNaN(due.getTime())) return '';

    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
    var dd = (d < 10 ? '0' : '') + d;
    var mm = (m < 10 ? '0' : '') + m;
    var shortDate = dd + '.' + mm + '.';
    var fullDate = dd + '.' + mm + '.' + y;

    var cls = 'is-upcoming';
    var label = '📅 ' + shortDate;
    if (task.status === 'done') {
      cls = 'is-done';
      label = '✓ ' + shortDate;
    } else if (diffDays < 0) {
      cls = 'is-overdue';
      label = '⚠ ' + shortDate;
    } else if (diffDays === 0) {
      cls = 'is-today';
      label = '⏱ Heute';
    } else if (diffDays <= 3) {
      cls = 'is-soon';
      label = '⏱ ' + shortDate;
    }
    return '<span class="card-due-badge ' + cls + '" title="Fällig am ' + escapeHtml(fullDate) + '">' + escapeHtml(label) + '</span>';
  }

  function sortVisibleTasks(list) {
    if (state.sortBy === 'manual') return list;
    return list.slice().sort(function (a, b) {
      if (state.sortBy === 'due') {
        var ad = a && a.dueDate ? String(a.dueDate) : '';
        var bd = b && b.dueDate ? String(b.dueDate) : '';
        if (ad && bd) return ad.localeCompare(bd);
        if (ad) return -1;
        if (bd) return 1;
        return 0;
      }
      if (state.sortBy === 'rarity') {
        return (b.rarity || 1) - (a.rarity || 1);
      }
      if (state.sortBy === 'newest') {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      return 0;
    });
  }

  function matchesSearchQuery(task, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    var deck = task && task.deckId ? getDeckById(task.deckId) : null;
    var haystacks = [
      task && task.title,
      task && task.note,
      task && task.folderPath,
      deck && deck.name
    ];
    for (var i = 0; i < haystacks.length; i++) {
      if (haystacks[i] && String(haystacks[i]).toLowerCase().indexOf(q) !== -1) {
        return true;
      }
    }
    if (task && Array.isArray(task.moves)) {
      for (var m = 0; m < task.moves.length; m++) {
        var mv = task.moves[m];
        if (!mv) continue;
        if ((mv.name && String(mv.name).toLowerCase().indexOf(q) !== -1) ||
            (mv.desc && String(mv.desc).toLowerCase().indexOf(q) !== -1)) {
          return true;
        }
      }
    }
    return false;
  }

  function getVisibleTasksForGrid(includeTaskId) {
    var sourceTasks = state.filterStatus === 'today'
      ? state.tasks
      : (state.filterStatus === 'all' ? getTasksInActiveDecks() : getTasksInActiveDeck());
    return sourceTasks.filter(function (t) {
      if (state.stagedDiscardIds.indexOf(t.id) !== -1 && t.id !== includeTaskId) return false;
      if (state.filterStatus === 'today') {
        if (!isTaskDueTodayOrOverdue(t)) return false;
      } else if (state.filterStatus !== 'all' && t.status !== state.filterStatus) {
        return false;
      }
      if (state.filterElement !== 'all' && t.element !== state.filterElement) return false;
      if (state.filterRarity !== 'all' && String(t.rarity) !== state.filterRarity) return false;
      if (state.searchQuery && !matchesSearchQuery(t, state.searchQuery)) return false;
      return true;
    });
  }

  function getVisibleEnergiesForGrid(includeEnergyId) {
    var hasSearch = state.searchQuery.trim().length > 0;
    var showEnergy = !hasSearch &&
      (state.filterStatus === 'open' || state.filterStatus === 'today' || state.filterStatus === 'all') &&
      (state.filterElement === 'all' || state.filterElement === 'orga') &&
      state.filterRarity === 'all';
    if (!showEnergy || !state.account || !Array.isArray(state.account.energyInventory)) return [];
    return state.account.energyInventory.filter(function (en) {
      return state.stagedDiscardIds.indexOf(en.id) === -1 || en.id === includeEnergyId;
    });
  }

  function getOrderedGridItems(visibleTasks, visibleEnergies) {
    var taskItems = visibleTasks.map(function (t) {
      return { kind: 'task', id: t.id, task: t };
    });
    var energyItems = visibleEnergies.map(function (en) {
      return { kind: 'energy', id: en.id, energy: en };
    });
    if (state.sortBy !== 'manual') {
      return sortVisibleTasks(visibleTasks).map(function (t) {
        return { kind: 'task', id: t.id, task: t };
      }).concat(energyItems);
    }
    var orderMap = {};
    (state.gridOrder || []).forEach(function (id, idx) {
      orderMap[id] = idx;
    });
    return taskItems.concat(energyItems).map(function (item, naturalIdx) {
      return { item: item, naturalIdx: naturalIdx };
    }).sort(function (a, b) {
      var ia = Object.prototype.hasOwnProperty.call(orderMap, a.item.id) ? orderMap[a.item.id] : 1e9 + a.naturalIdx;
      var ib = Object.prototype.hasOwnProperty.call(orderMap, b.item.id) ? orderMap[b.item.id] : 1e9 + b.naturalIdx;
      return ia - ib;
    }).map(function (entry) { return entry.item; });
  }

  function attachDeckDrag(boxEl, deckId, isArchivedSource) {
    if (!boxEl) return;
    boxEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || state.editMode) return;
      if (isArchivedSource && e.target.closest('.archive-fan')) return;
      if (!isArchivedSource && e.target.closest('.deckbox-placed-sticker') && state.activeDeckId === deckId) return;
      var deck = getDeckById(deckId);
      if (!deck) return;

      var startX = e.clientX;
      var startY = e.clientY;
      var lastX = startX;
      var lastY = startY;
      var started = false;
      var isTouch = (e.pointerType === 'touch');
      var holdTimer = null;
      var edgeScrollTimer = null;
      var edgeScrollRaf = null;
      var edgeScrollDir = 0;
      var ghost = null;
      var indicator = null;
      var currentInsertIdx = -1;
      var dropToArchive = false;
      var elArchiveTab = elArchiveStrap || document.getElementById('btn-archive-strap');

      function beginDrag(cx, cy) {
        started = true;
        if (isArchivedSource && elDeckWorkspace) {
          elDeckWorkspace.classList.remove('has-archive-preview');
        }
        var tab = boxEl.querySelector('.deckbox-tab');
        var body = boxEl.querySelector('.deckbox-body');
        var rect = body ? body.getBoundingClientRect() : boxEl.getBoundingClientRect();
        ghost = document.createElement('div');
        ghost.className = 'deck-drag-ghost';
        ghost.style.width = Math.round(rect.width) + 'px';
        ghost.style.setProperty('--ghost-body-h', Math.round(rect.height) + 'px');
        ghost.style.left = cx + 'px';
        ghost.style.top = cy + 'px';
        ghost.style.setProperty('--deck-color', deck.color || '#CD1719');
        if (tab) ghost.appendChild(tab.cloneNode(true));
        if (body) ghost.appendChild(body.cloneNode(true));
        document.body.appendChild(ghost);

        indicator = document.createElement('div');
        indicator.className = 'deck-drop-indicator';
        indicator.hidden = true;
        document.body.appendChild(indicator);

        boxEl.classList.add('is-dragging-source');
        if (elProjectDeckBar && isArchivedSource) elProjectDeckBar.classList.add('is-deck-drop-ready');
      }

      function updateDropTarget(cx, cy) {
        currentInsertIdx = -1;
        dropToArchive = false;
        if (elArchiveTab) elArchiveTab.classList.remove('is-archive-drop-target');

        if (!isArchivedSource) {
          if (elArchiveTab) {
            var tabR = elArchiveTab.getBoundingClientRect();
            if (cx >= tabR.left - 8 && cx <= tabR.right + 8 && cy >= tabR.top - 8 && cy <= tabR.bottom + 8) {
              dropToArchive = true;
              elArchiveTab.classList.add('is-archive-drop-target');
              if (indicator) indicator.hidden = true;
              return;
            }
          }
          if (elGrid && elGrid.classList.contains('is-deck-archive-grid')) {
            var gR = elGrid.getBoundingClientRect();
            if (cx >= gR.left && cx <= gR.right && cy >= gR.top && cy <= gR.bottom) {
              dropToArchive = true;
              if (elArchiveTab) elArchiveTab.classList.add('is-archive-drop-target');
              if (indicator) indicator.hidden = true;
              return;
            }
          }
        }

        if (!elProjectDeckBar || !elProjectDeckList || !indicator) return;
        var barRect = elProjectDeckBar.getBoundingClientRect();
        if (cx < barRect.left - 16 || cx > barRect.right + 16 || cy < barRect.top - 22 || cy > barRect.bottom + 22) {
          indicator.hidden = true;
          return;
        }
        var activeBoxes = Array.prototype.slice.call(
          elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]:not([data-deck-id="all"])')
        );
        var allBox = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="all"]');
        var refBox = activeBoxes[0] || allBox || elProjectDeckList;
        var refBody = refBox ? (refBox.querySelector('.deckbox-body') || refBox) : null;
        var refRect = refBody ? refBody.getBoundingClientRect() : barRect;

        var indX = refRect.right + 6;
        if (!activeBoxes.length) {
          currentInsertIdx = 0;
          if (allBox) {
            indX = allBox.getBoundingClientRect().right + 6;
          } else {
            indX = barRect.left + 20;
          }
        } else {
          currentInsertIdx = activeBoxes.length;
          for (var i = 0; i < activeBoxes.length; i++) {
            var r = activeBoxes[i].getBoundingClientRect();
            if (cx < r.left + r.width / 2) {
              currentInsertIdx = i;
              var prevEl = i === 0 ? allBox : activeBoxes[i - 1];
              var prevRight = prevEl ? prevEl.getBoundingClientRect().right : (r.left - 12);
              indX = (prevRight + r.left) / 2;
              break;
            }
          }
          if (currentInsertIdx === activeBoxes.length) {
            indX = activeBoxes[activeBoxes.length - 1].getBoundingClientRect().right + 6;
          }
        }

        indicator.style.left = Math.round(indX - 1) + 'px';
        indicator.style.top = Math.round(refRect.top - 4) + 'px';
        indicator.style.height = Math.round(refRect.height + 8) + 'px';
        indicator.hidden = false;
      }

      function preventTouchScroll(ev) {
        if (started) ev.preventDefault();
      }

      function stopEdgeScroll() {
        if (edgeScrollTimer) {
          clearTimeout(edgeScrollTimer);
          edgeScrollTimer = null;
        }
        if (edgeScrollRaf) {
          cancelAnimationFrame(edgeScrollRaf);
          edgeScrollRaf = null;
        }
        edgeScrollDir = 0;
      }

      function performEdgeScrollStep() {
        if (!started || edgeScrollDir === 0) {
          stopEdgeScroll();
          return;
        }
        var maxOff = Math.max(0, getActiveDecks().length - getDeckBarVisibleCount());
        var curOff = state.deckBarOffset || 0;
        var nextOff = Math.max(0, Math.min(maxOff, curOff + edgeScrollDir));
        if (nextOff === curOff) {
          stopEdgeScroll();
          return;
        }
        state.deckBarOffset = nextOff;
        renderProjectDeckBar();
        if (elProjectDeckList && !isArchivedSource) {
          var srcBox = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + deckId + '"]');
          if (srcBox) srcBox.classList.add('is-dragging-source');
        }
        updateDropTarget(lastX, lastY);
        edgeScrollTimer = setTimeout(performEdgeScrollStep, 280);
      }

      function updateEdgeScroll(cx, cy) {
        if (!started || dropToArchive || !elProjectDeckBar) {
          stopEdgeScroll();
          return;
        }
        if (isMobileDeckViewport() && elProjectDeckList && !isArchivedSource) {
          var maxSl = Math.max(0, elProjectDeckList.scrollWidth - elProjectDeckList.clientWidth);
          if (maxSl <= 0) {
            stopEdgeScroll();
            return;
          }
          var barRectM = elProjectDeckBar.getBoundingClientRect();
          var dirM = 0;
          if (cy >= barRectM.top - 32 && cy <= barRectM.bottom + 32) {
            if (cx <= barRectM.left + 44 && elProjectDeckList.scrollLeft > 1) {
              dirM = -1;
            } else if (cx >= barRectM.right - 44 && elProjectDeckList.scrollLeft < maxSl - 1) {
              dirM = 1;
            }
          }
          if (dirM === edgeScrollDir) return;
          stopEdgeScroll();
          edgeScrollDir = dirM;
          if (dirM !== 0) {
            var tickMobileEdge = function () {
              if (!started || edgeScrollDir === 0 || !elProjectDeckList) {
                stopEdgeScroll();
                return;
              }
              var curMax = Math.max(0, elProjectDeckList.scrollWidth - elProjectDeckList.clientWidth);
              var nextSl = Math.max(0, Math.min(curMax, elProjectDeckList.scrollLeft + edgeScrollDir * 7));
              if (nextSl === elProjectDeckList.scrollLeft) {
                stopEdgeScroll();
                return;
              }
              elProjectDeckList.scrollLeft = nextSl;
              updateDropTarget(lastX, lastY);
              edgeScrollRaf = requestAnimationFrame(tickMobileEdge);
            };
            edgeScrollRaf = requestAnimationFrame(tickMobileEdge);
          }
          return;
        }
        var maxOff = Math.max(0, getActiveDecks().length - getDeckBarVisibleCount());
        if (maxOff <= 0) {
          stopEdgeScroll();
          return;
        }
        var barRect = elProjectDeckBar.getBoundingClientRect();
        var dir = 0;
        if (cy >= barRect.top - 32 && cy <= barRect.bottom + 32) {
          if (cx <= barRect.left + 44 && (state.deckBarOffset || 0) > 0) {
            dir = -1;
          } else if (cx >= barRect.right - 44 && (state.deckBarOffset || 0) < maxOff) {
            dir = 1;
          }
        }
        if (dir === edgeScrollDir) return;
        stopEdgeScroll();
        edgeScrollDir = dir;
        if (dir !== 0) {
          edgeScrollTimer = setTimeout(performEdgeScrollStep, 140);
        }
      }

      function cleanup() {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        stopEdgeScroll();
        activeDeckTouchDrag = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (isTouch && !isArchivedSource) {
          window.removeEventListener('touchmove', preventTouchScroll);
        }
        boxEl.classList.remove('is-dragging-source');
        if (elProjectDeckList) {
          elProjectDeckList.querySelectorAll('.deckbox-card.is-dragging-source').forEach(function (el) {
            el.classList.remove('is-dragging-source');
          });
        }
        if (elProjectDeckBar) elProjectDeckBar.classList.remove('is-deck-drop-ready');
        if (elArchiveTab) elArchiveTab.classList.remove('is-archive-drop-target');
        if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
        if (indicator && indicator.parentNode) indicator.parentNode.removeChild(indicator);
      }

      function onMove(mv) {
        var cx = mv.clientX;
        var cy = mv.clientY;
        var dx = cx - lastX;
        lastX = cx;
        lastY = cy;
        if (!started) {
          if (isTouch && !isArchivedSource) {
            if (Math.hypot(cx - startX, cy - startY) > 9) {
              cleanup();
            }
            return;
          }
          if (Math.hypot(cx - startX, cy - startY) < 7) return;
          beginDrag(cx, cy);
        }
        var tilt = Math.max(-14, Math.min(14, dx * 0.9));
        if (ghost) {
          ghost.style.left = cx + 'px';
          ghost.style.top = cy + 'px';
          ghost.style.setProperty('--drag-tilt', tilt.toFixed(1) + 'deg');
        }
        updateDropTarget(cx, cy);
        updateEdgeScroll(cx, cy);
      }

      function onUp() {
        cleanup();
        if (!started) return;
        suppressNextDeckClick = true;
        setTimeout(function () { suppressNextDeckClick = false; }, 90);

        if (dropToArchive && !isArchivedSource) {
          deck.archived = true;
          deck.archivedAt = Date.now();
          if (state.activeDeckId === deckId) state.activeDeckId = 'all';
          saveDecks();
          populateDeckSelects();
          renderGrid();
          return;
        }

        if (currentInsertIdx < 0) return;

        var activeDecksBefore = getActiveDecks();
        var fromIdx = activeDecksBefore.findIndex(function (d) { return d.id === deckId; });
        var globalInsertIdx = isMobileDeckViewport()
          ? currentInsertIdx
          : (currentInsertIdx + (state.deckBarOffset || 0));
        var targetIdx = (!isArchivedSource && fromIdx >= 0 && globalInsertIdx > fromIdx)
          ? globalInsertIdx - 1
          : globalInsertIdx;
        if (!isArchivedSource && fromIdx === targetIdx) return;

        delete deck.archived;
        delete deck.archivedAt;
        var activeRest = state.decks.filter(function (d) { return d && !d.archived && d.id !== deckId; });
        var archivedRest = state.decks.filter(function (d) { return d && !!d.archived && d.id !== deckId; });
        var clampedIdx = Math.max(0, Math.min(activeRest.length, targetIdx));
        activeRest.splice(clampedIdx, 0, deck);
        state.decks = activeRest.concat(archivedRest);

        if (isArchivedSource) {
          saveDecks();
          populateDeckSelects();
          renderGrid();
        } else {
          saveDecks();
          populateDeckSelects();
          renderProjectDeckBar();
        }

        var updatedBox = elProjectDeckList && elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + deck.id + '"]');
        if (updatedBox) {
          updatedBox.classList.remove('is-drop-pulse');
          void updatedBox.offsetWidth;
          updatedBox.classList.add('is-drop-pulse');
        }
      }

      function onCancel() { cleanup(); }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (isTouch && !isArchivedSource) {
        window.addEventListener('touchmove', preventTouchScroll, { passive: false });
        holdTimer = setTimeout(function () {
          holdTimer = null;
          activeDeckTouchDrag = true;
          if (navigator.vibrate) {
            try { navigator.vibrate(18); } catch (_) {}
          }
          beginDrag(lastX, lastY);
          updateDropTarget(lastX, lastY);
        }, 360);
      }
    });
  }

  var ARCHIVE_MONTH_NAMES = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
  ];

  function getArchiveMonthKey(ts) {
    var d = new Date((typeof ts === 'number' && ts > 0) ? ts : Date.now());
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    return y + '-' + m;
  }

  function formatArchiveMonthParts(ym) {
    var parts = String(ym || '').split('-');
    var year = parts[0] || String(new Date().getFullYear());
    var mIdx = Math.max(0, Math.min(11, (parseInt(parts[1], 10) || 1) - 1));
    return {
      year: year,
      monthName: ARCHIVE_MONTH_NAMES[mIdx] || '',
      shortBadge: String(parts[1] || '01') + '/' + year.slice(-2)
    };
  }

  function buildArchiveFanMarkup(tasks) {
    var sourceTasks = tasks || [];
    var openFirst = sourceTasks.filter(function (t) {
      return t.status === 'open' && state.stagedDiscardIds.indexOf(t.id) === -1;
    });
    var doneRest = sourceTasks.filter(function (t) {
      return openFirst.indexOf(t) === -1;
    });
    var pool = sortVisibleTasks(openFirst).concat(sortVisibleTasks(doneRest));
    var preview = pool.slice(0, 5);
    if (!preview.length) {
      return '<span class="archive-fan is-empty" aria-hidden="true"></span>';
    }
    var n = preview.length;
    var mid = (n - 1) / 2;
    var cardsHtml = preview.map(function (t, idx) {
      var offset = idx - mid;
      var rot = (offset * 8).toFixed(1) + 'deg';
      var fx = Math.round(offset * 40) + 'px';
      var fy = Math.round(Math.abs(offset) * 7 - 12) + 'px';
      var staticCardHtml = buildCardMarkup(t)
        .replace(/<button\b/g, '<span')
        .replace(/<\/button>/g, '</span>');
      return (
        '<span class="archive-fan-card" data-task-id="' + escapeHtml(t.id) + '" style="--fan-x:' + fx + ';--fan-y:' + fy + ';--fan-rot:' + rot + ';--fan-z:' + (idx + 1) + '">' +
          staticCardHtml +
        '</span>'
      );
    }).join('');
    return '<span class="archive-fan" aria-hidden="true"><span class="archive-fan-lift">' + cardsHtml + '</span></span>';
  }

  function syncArchiveMonthFilterUI(monthCounts) {
    var mVal = state.archiveMonthFilter || 'all';
    if (elArchiveMonthBtn) {
      elArchiveMonthBtn.classList.toggle('is-active', mVal !== 'all');
    }
    if (elArchiveMonthBadge) {
      if (mVal !== 'all') {
        elArchiveMonthBadge.textContent = formatArchiveMonthParts(mVal).shortBadge;
        elArchiveMonthBadge.hidden = false;
      } else {
        elArchiveMonthBadge.textContent = '';
        elArchiveMonthBadge.hidden = true;
      }
    }
    if (elArchiveMonthPopover) {
      var keys = Object.keys(monthCounts || {}).sort().reverse();
      var totalCount = 0;
      keys.forEach(function (k) { totalCount += monthCounts[k]; });
      var opts = [
        '<button type="button" class="archive-month-option' + (mVal === 'all' ? ' is-active' : '') + '" data-month="all">' +
          '<span>Alle Monate</span><span class="archive-month-count">' + totalCount + '</span>' +
        '</button>'
      ];
      keys.forEach(function (k) {
        var lbl = formatArchiveMonthParts(k);
        opts.push(
          '<button type="button" class="archive-month-option' + (mVal === k ? ' is-active' : '') + '" data-month="' + escapeHtml(k) + '">' +
            '<span>' + escapeHtml(lbl.year + ' / ' + lbl.monthName) + '</span>' +
            '<span class="archive-month-count">' + monthCounts[k] + '</span>' +
          '</button>'
        );
      });
      elArchiveMonthPopover.innerHTML = opts.join('');
    }
  }

  function renderGrid() {
    updateHeaderStats();
    renderProjectDeckBar();

    var isArchiveMode = state.filterStatus === 'archive';
    if (elDeckWorkspace) elDeckWorkspace.classList.toggle('is-archive-view', isArchiveMode);
    if (elGrid) elGrid.classList.toggle('is-deck-archive-grid', isArchiveMode);
    elEmpty.hidden = true;

    if (!isArchiveMode) {
      if (elDeckWorkspace) elDeckWorkspace.classList.remove('has-archive-preview');
      if (elArchiveMonthPopover) elArchiveMonthPopover.hidden = true;
    }

    if (isArchiveMode) {
      var allArchived = getArchivedDecks().slice().sort(function (a, b) {
        var ta = (typeof a.archivedAt === 'number') ? a.archivedAt : 0;
        var tb = (typeof b.archivedAt === 'number') ? b.archivedAt : 0;
        return tb - ta;
      });
      var monthCounts = {};
      allArchived.forEach(function (d) {
        var mk = getArchiveMonthKey(d.archivedAt);
        monthCounts[mk] = (monthCounts[mk] || 0) + 1;
      });
      syncArchiveMonthFilterUI(monthCounts);

      var aq = (state.archiveSearchQuery || '').trim().toLowerCase();
      var mFilter = state.archiveMonthFilter || 'all';
      var filteredDecks = allArchived.filter(function (d) {
        if (mFilter !== 'all' && getArchiveMonthKey(d.archivedAt) !== mFilter) return false;
        if (!aq) return true;
        if ((d.name || '').toLowerCase().indexOf(aq) !== -1) return true;
        return state.tasks.some(function (t) {
          return t.deckId === d.id && (t.title || '').toLowerCase().indexOf(aq) !== -1;
        });
      });

      var byMonth = {};
      filteredDecks.forEach(function (d) {
        var mk = getArchiveMonthKey(d.archivedAt);
        if (!byMonth[mk]) byMonth[mk] = [];
        byMonth[mk].push(d);
      });

      var sectionKeys = Object.keys(byMonth);
      if (!aq && mFilter === 'all') {
        var now = new Date();
        for (var mi = 0; mi < 3; mi++) {
          var dt = new Date(now.getFullYear(), now.getMonth() - mi, 1);
          var mKey = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
          if (sectionKeys.indexOf(mKey) === -1) sectionKeys.push(mKey);
        }
      }
      sectionKeys.sort().reverse();

      if (!sectionKeys.length) {
        elGrid.innerHTML =
          '<div class="deck-archive-empty">' +
            'Keine archivierten Decks gefunden.' +
            '<small>Passe den Suchbegriff oder Monatsfilter rechts oben an.</small>' +
          '</div>';
        return;
      }

      var sectionsHtml = sectionKeys.map(function (mk) {
        var list = byMonth[mk] || [];
        var lbl = formatArchiveMonthParts(mk);
        var totalDeckSlots = Math.max(6, Math.ceil(list.length / 6) * 6);
        var slotsArr = [];
        for (var as = 0; as < totalDeckSlots; as++) {
          if (as < list.length) {
            var d = list[as];
            var deckTasks = state.tasks.filter(function (t) { return t.deckId === d.id; });
            slotsArr.push(
              '<div class="deck-archive-slot has-deck">' +
                '<div class="deckbox-card is-archived-deck" data-deck-id="' + escapeHtml(d.id) + '" style="--deck-color:' + escapeHtml(d.color || '#CD1719') + '" title="Hovern für Karten-Vorschau · Nach oben ziehen zum Wiederherstellen">' +
                  '<span class="deckbox-tab" aria-hidden="true"></span>' +
                  buildArchiveFanMarkup(deckTasks) +
                  '<span class="deckbox-body">' +
                    '<span class="deckbox-edit-badge" aria-hidden="true">✎</span>' +
                    '<span class="deckbox-count">' + deckTasks.length + '</span>' +
                    buildDeckArtMarkup(d) +
                    buildDeckStickersMarkup(d) +
                  '</span>' +
                  '<span class="deckbox-label-wrap"><span class="deckbox-name">' + escapeHtml(d.name) + '</span></span>' +
                '</div>' +
              '</div>'
            );
          } else {
            slotsArr.push('<div class="deck-archive-slot is-empty" aria-hidden="true"></div>');
          }
        }
        return (
          '<section class="deck-archive-month-section" data-archive-month="' + escapeHtml(mk) + '">' +
            '<div class="deck-archive-month-head">' +
              '<span class="archive-month-year">' + escapeHtml(lbl.year) + '</span>' +
              '<span class="archive-month-name">/ ' + escapeHtml(lbl.monthName) + '</span>' +
            '</div>' +
            '<div class="deck-archive-month-grid">' + slotsArr.join('') + '</div>' +
          '</section>'
        );
      });

      elGrid.innerHTML = sectionsHtml.join('');
      syncDeckArtAspects(elGrid);
      elGrid.querySelectorAll('.deckbox-card.is-archived-deck').forEach(function (box) {
        var dId = box.getAttribute('data-deck-id');
        attachSimeySpring(box, 4.5);
        attachDeckDrag(box, dId, true);
        box.addEventListener('mouseenter', function () {
          if (elDeckWorkspace && !box.classList.contains('is-dragging-source')) {
            elDeckWorkspace.classList.add('has-archive-preview');
          }
        });
        box.addEventListener('mouseleave', function () {
          if (elDeckWorkspace) {
            elDeckWorkspace.classList.remove('has-archive-preview');
          }
        });
        box.querySelectorAll('.archive-fan-card[data-task-id]').forEach(function (cardEl) {
          cardEl.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (box.classList.contains('is-dragging-source')) return;
            var tId = cardEl.getAttribute('data-task-id');
            if (tId) openInspector(tId);
          });
        });
        box.addEventListener('click', function () {
          if (suppressNextDeckClick) {
            suppressNextDeckClick = false;
            return;
          }
          if (state.editMode) openDeckModal(dId);
        });
      });
      return;
    }

    var orderedItems = getOrderedGridItems(getVisibleTasksForGrid(), getVisibleEnergiesForGrid());
    var totalCards = orderedItems.length;
    var totalSlots = Math.max(40, Math.ceil(totalCards / 4) * 4);
    var slotsHtml = [];
    for (var s = 0; s < totalSlots; s++) {
      if (s < orderedItems.length) {
        var item = orderedItems[s];
        if (item.kind === 'task') {
          var task = item.task;
          var entering = task.id === state.newestTaskId ? ' is-entering' : '';
          slotsHtml.push(
            '<div class="card-slot has-card" data-slot-id="' + escapeHtml(task.id) + '" data-slot-task-id="' + escapeHtml(task.id) + '">' +
              '<div class="poke-card-wrap' + entering + '">' + buildCardMarkup(task) + '</div>' +
            '</div>'
          );
        } else {
          var en = item.energy;
          slotsHtml.push(
            '<div class="card-slot has-card is-energy-slot" data-slot-id="' + escapeHtml(en.id) + '">' +
              '<div class="poke-card-wrap">' + buildWaterEnergyCardMarkup(en.id) + '</div>' +
            '</div>'
          );
        }
      } else {
        slotsHtml.push('<div class="card-slot is-empty" data-slot-empty="1" aria-hidden="true"></div>');
      }
    }
    elGrid.innerHTML = slotsHtml.join('');

    state.newestTaskId = null;

    var cardEls = elGrid.querySelectorAll('.poke-card');
    cardEls.forEach(function (cardEl) {
      syncCardClipVars(cardEl);
      syncCardScale(cardEl);
      attachSimeySpring(cardEl, 3.5);

      var taskIdAttr = cardEl.getAttribute('data-task-id');
      var energyIdAttr = cardEl.getAttribute('data-energy-id');
      if (energyIdAttr) {
        attachCardPointerDrag(cardEl, 'energy', energyIdAttr);
      } else if (taskIdAttr) {
        var taskObj = state.tasks.find(function (t) { return t.id === taskIdAttr; });
        if (taskObj && (taskObj.status === 'open' || (taskObj.status === 'done' && state.filterStatus === 'done'))) {
          attachCardPointerDrag(cardEl, 'task', taskIdAttr);
        }
      }

      cardEl.addEventListener('click', function (e) {
        if (state.suppressNextClick) return;
        if (energyIdAttr) {
          triggerEnergyCardPop(
            '💧 KASTELL WASSER',
            'Ziehe diese Energiekarte auf den Ablagestapel rechts unten (oder nutze sie im Beutel), um deinen Trink-Balken auf 100 % zu füllen (+15 XP).'
          );
          return;
        }
        var checkBtn = e.target.closest('.move-check-btn');
        var taskId = cardEl.getAttribute('data-task-id');
        if (checkBtn) {
          e.stopPropagation();
          var moveRow = checkBtn.closest('.move-row');
          toggleMove(taskId, moveRow.getAttribute('data-move-id'), checkBtn);
          return;
        }
        openInspector(taskId);
      });
    });

    requestAnimationFrame(syncAllCardScales);
  }

  function burstSparkles(originEl) {
    var rect = originEl
      ? originEl.getBoundingClientRect()
      : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    var ox = rect.left + rect.width / 2;
    var oy = rect.top + rect.height / 2;
    var colors = ['#38bdf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'];

    for (var i = 0; i < 20; i++) {
      var bit = document.createElement('span');
      bit.className = 'confetti-bit';
      var angle = (Math.PI * 2 * i) / 20;
      var dist = 45 + Math.random() * 90;
      bit.style.left = ox + 'px';
      bit.style.top = oy + 'px';
      bit.style.background = colors[i % colors.length];
      bit.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
      bit.style.setProperty('--ty', Math.sin(angle) * dist - 20 + 'px');
      elConfettiLayer.appendChild(bit);
      setTimeout(function (node) {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 950, bit);
    }
  }

  function toggleMove(taskId, moveId, originEl) {
    var task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;
    var move = task.moves.find(function (m) { return m.id === moveId; });
    if (!move) return;
    move.done = !move.done;
    if (move.done) {
      if (originEl) burstSparkles(originEl);
      if (!move.xpAwarded) {
        move.xpAwarded = true;
        handleXpGain(10, '+10 XP (Teil-Schritt)');
      }
    }
    saveState();
    renderGrid();
    if (state.selectedTaskId === taskId) renderInspectorContent();
  }

  function syncEditModeUi() {
    if (elEditModeBtn) {
      elEditModeBtn.classList.toggle('is-active', state.editMode);
      elEditModeBtn.setAttribute('aria-pressed', String(state.editMode));
      elEditModeBtn.title = state.editMode
        ? 'Bearbeitungsmodus aktiv (zum Beenden klicken)'
        : 'Bearbeitungsmodus aktivieren (Karten & Decks bearbeiten)';
    }
    document.body.classList.toggle('is-edit-mode', state.editMode);
    if (elModal) {
      elModal.classList.toggle('is-view-only', !state.editMode);
    }
  }

  var inspectorLeaveTimer = null;

  function resetForgeForm() {
    state.editingTaskId = null;
    if (elInputTitle) elInputTitle.value = '';
    if (elOverride) elOverride.value = '1';
    syncEffortSliderUi(elOverride, elForgeRarityLabel);
    state.forgeElement = 'grafik';
    if (elForgeCategoryPicker) {
      elForgeCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-element') === 'grafik');
      });
    }
    if (elInputFolder) elInputFolder.value = '';
    syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);
    if (elInputDueDate) elInputDueDate.value = '';
    syncDueClearBtn(elInputDueDate, elForgeClearDueBtn);
    state.forgeSubtasks = [
      { title: '', desc: '', power: 30 }
    ];
    if (elForgeModalTitle) elForgeModalTitle.textContent = 'Neue Aufgaben-Karte erstellen';
    if (elForgeSubmitBtn) elForgeSubmitBtn.innerHTML = '<span class="btn-spark">✦</span><span>Karte erstellen</span>';
    if (elForgeDeleteBtn) elForgeDeleteBtn.hidden = true;
    setPendingImage(null, null);
    renderForgeSubtasks();
    renderForgePreview();
  }

  function openForgeForEdit(taskId) {
    var task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;
    state.editingTaskId = task.id;
    if (elInputTitle) elInputTitle.value = task.title || '';
    if (elInputFolder) elInputFolder.value = task.folderPath || '';
    syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);

    state.forgeElement = Engine.ELEMENTS[task.element] ? task.element : 'grafik';
    if (elForgeCategoryPicker) {
      elForgeCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-element') === state.forgeElement);
      });
    }
    if (elForgeDeckSelect) {
      elForgeDeckSelect.value = getDeckById(task.deckId) ? task.deckId : '';
    }
    if (elOverride) {
      elOverride.value = String(task.rarity || 1);
      syncEffortSliderUi(elOverride, elForgeRarityLabel);
    }
    if (elInputDueDate) elInputDueDate.value = task.dueDate || '';
    syncDueClearBtn(elInputDueDate, elForgeClearDueBtn);

    state.pendingImageData = task.imageData || null;
    state.pendingImagePalette = task.palette || null;
    state.pendingImageFit = task.imageFit || 'cover';
    state.pendingImageZoom = typeof task.imageZoom === 'number' ? task.imageZoom : 1;
    state.pendingImageOffsetX = typeof task.imageOffsetX === 'number' ? task.imageOffsetX : 0;
    state.pendingImageOffsetY = typeof task.imageOffsetY === 'number' ? task.imageOffsetY : 0;
    syncForgeImageChipUi();
    syncForgeCropUi();

    var existingMoves = Array.isArray(task.moves) ? task.moves.slice(0, MAX_SUBTASKS) : [];
    state.forgeSubtasks = existingMoves.map(function (m) {
      return {
        id: m.id,
        title: m.title || '',
        desc: m.desc || '',
        power: m.power || 30,
        done: !!m.done
      };
    });
    if (state.forgeSubtasks.length === 0) {
      state.forgeSubtasks.push({ title: '', desc: '', power: 30 });
    } else if (
      state.forgeSubtasks.length < MAX_SUBTASKS &&
      isSubtaskFilled(state.forgeSubtasks[state.forgeSubtasks.length - 1])
    ) {
      state.forgeSubtasks.push({ title: '', desc: '', power: 30 });
    }

    if (elForgeModalTitle) elForgeModalTitle.textContent = 'Aufgaben-Karte bearbeiten';
    if (elForgeSubmitBtn) elForgeSubmitBtn.innerHTML = '<span class="btn-spark">✓</span><span>Änderungen speichern</span>';
    if (elForgeDeleteBtn) elForgeDeleteBtn.hidden = false;

    renderForgeSubtasks();
    renderForgePreview();
    setForgeOpen(true);
  }

  function openInspector(taskId) {
    if (state.editMode) {
      openForgeForEdit(taskId);
      return;
    }
    if (inspectorLeaveTimer) {
      clearTimeout(inspectorLeaveTimer);
      inspectorLeaveTimer = null;
    }
    state.selectedTaskId = taskId;
    syncEditModeUi();
    if (elModal) elModal.classList.remove('is-leaving');
    elModal.hidden = false;
    renderInspectorContent();
  }

  function closeInspector(immediate) {
    if (inspectorLeaveTimer) {
      clearTimeout(inspectorLeaveTimer);
      inspectorLeaveTimer = null;
    }
    if (!elModal || elModal.hidden) {
      state.selectedTaskId = null;
      return;
    }
    if (immediate === true) {
      elModal.classList.remove('is-leaving');
      elModal.hidden = true;
      state.selectedTaskId = null;
      return;
    }
    if (elModal.classList.contains('is-leaving')) return;
    elModal.classList.add('is-leaving');
    inspectorLeaveTimer = setTimeout(function () {
      elModal.classList.remove('is-leaving');
      elModal.hidden = true;
      state.selectedTaskId = null;
      inspectorLeaveTimer = null;
    }, 310);
  }

  function applyCropVars(task) {
    var zoom = typeof task.imageZoom === 'number' ? task.imageZoom : 1;
    var offX = typeof task.imageOffsetX === 'number' ? task.imageOffsetX : 0;
    var offY = typeof task.imageOffsetY === 'number' ? task.imageOffsetY : 0;

    document.querySelectorAll('.poke-card[data-task-id="' + task.id + '"]').forEach(function (cardEl) {
      cardEl.style.setProperty('--img-zoom', String(zoom));
      cardEl.style.setProperty('--img-x', offX + '%');
      cardEl.style.setProperty('--img-y', offY + '%');
    });

    elZoomSlider.value = String(zoom);
    elZoomVal.textContent = zoom.toFixed(2).replace(/0$/, '') + '×';
    elPanXSlider.value = String(offX);
    elPanXVal.textContent = offX + '%';
    elPanYSlider.value = String(offY);
    elPanYVal.textContent = offY + '%';
  }

  function attachInspectorCropHandlers(cardEl, task) {
    if (!cardEl || !task.imageData) return;
    cardEl.classList.add('can-pan');

    var isPanning = false;
    var startX = 0;
    var startY = 0;
    var origX = 0;
    var origY = 0;

    cardEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('.move-check-btn')) return;
      isPanning = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = typeof task.imageOffsetX === 'number' ? task.imageOffsetX : 0;
      origY = typeof task.imageOffsetY === 'number' ? task.imageOffsetY : 0;
      cardEl.classList.add('is-panning');
      try { cardEl.setPointerCapture(e.pointerId); } catch (err) {}
    });

    cardEl.addEventListener('pointermove', function (e) {
      if (!isPanning) return;
      var rect = cardEl.getBoundingClientRect();
      var dxPct = ((e.clientX - startX) / rect.width) * 100;
      var dyPct = ((e.clientY - startY) / rect.height) * 100;
      task.imageOffsetX = clamp(Math.round(origX + dxPct), -50, 50);
      task.imageOffsetY = clamp(Math.round(origY + dyPct), -50, 50);
      applyCropVars(task);
    });

    function endPan(e) {
      if (!isPanning) return;
      isPanning = false;
      cardEl.classList.remove('is-panning');
      try { cardEl.releasePointerCapture(e.pointerId); } catch (err) {}
      saveState();
    }

    cardEl.addEventListener('pointerup', endPan);
    cardEl.addEventListener('pointercancel', endPan);

    cardEl.addEventListener('wheel', function (e) {
      e.preventDefault();
      var delta = e.deltaY < 0 ? 0.1 : -0.1;
      var curZoom = typeof task.imageZoom === 'number' ? task.imageZoom : 1;
      task.imageZoom = clamp(Math.round((curZoom + delta) * 100) / 100, 1, 3);
      applyCropVars(task);
      saveState();
    }, { passive: false });
  }

  function refreshInspectorCardPreview(task) {
    if (!task) return;
    var bigCard = mountScaledCardInSlot(elModalSlot, buildCardMarkup(task));
    if (bigCard) {
      syncCardClipVars(bigCard);
      attachSimeySpring(bigCard, 3.8);
      if (state.editMode) attachInspectorCropHandlers(bigCard, task);
    }
    renderGrid();
  }

  function syncModalSubtasksToTask(task, draftList) {
    if (!task) return;
    var nextMoves = [];
    for (var i = 0; i < draftList.length; i++) {
      var st = draftList[i];
      if (!st) continue;
      var t = (st.title || '').trim();
      var d = (st.desc || '').trim();
      if (!t && !d) continue;
      nextMoves.push({
        id: st.id || ('m-' + (nextMoves.length + 1)),
        title: t || ('Schritt ' + (nextMoves.length + 1)),
        desc: d,
        power: Math.max(10, Math.min(500, parseInt(st.power, 10) || 30)),
        done: !!st.done,
        xpAwarded: !!st.xpAwarded
      });
    }
    task.moves = nextMoves;
    var sumPower = nextMoves.reduce(function (acc, mv) { return acc + (mv.power || 0); }, 0);
    task.hp = nextMoves.length ? Math.max(30, Math.round(sumPower / 10) * 10) : 50;
    saveState();
    refreshInspectorCardPreview(task);
  }

  function appendModalSubtaskRow(task, draftList, idx) {
    if (!elModalSubtasksList) return;
    var st = draftList[idx];
    var rowEl = document.createElement('div');
    rowEl.className = 'forge-subtask-row';
    rowEl.setAttribute('data-sub-idx', String(idx));
    rowEl.innerHTML =
      '<input type="text" class="subtask-title-input" placeholder="Unterpunkt ' + (idx + 1) + ' (Titel)..." maxlength="48" value="' + escapeHtml(st.title || '') + '" />' +
      '<input type="text" class="subtask-desc-input" placeholder="Beschreibung (optional)..." maxlength="72" value="' + escapeHtml(st.desc || '') + '" />';

    var tInp = rowEl.querySelector('.subtask-title-input');
    var dInp = rowEl.querySelector('.subtask-desc-input');

    function handleEdit() {
      while (
        draftList.length > 1 &&
        !isSubtaskFilled(draftList[draftList.length - 1]) &&
        !isSubtaskFilled(draftList[draftList.length - 2])
      ) {
        draftList.pop();
        if (elModalSubtasksList.lastElementChild) {
          elModalSubtasksList.removeChild(elModalSubtasksList.lastElementChild);
        }
      }
      if (draftList.length < MAX_SUBTASKS && isSubtaskFilled(draftList[draftList.length - 1])) {
        var nextIdx = draftList.length;
        draftList.push({ title: '', desc: '', power: 30, done: false });
        appendModalSubtaskRow(task, draftList, nextIdx);
      }
      syncModalSubtasksToTask(task, draftList);
    }

    if (tInp) {
      tInp.addEventListener('input', function () {
        draftList[idx].title = tInp.value;
        handleEdit();
      });
    }
    if (dInp) {
      dInp.addEventListener('input', function () {
        draftList[idx].desc = dInp.value;
        handleEdit();
      });
    }
    elModalSubtasksList.appendChild(rowEl);
  }

  function renderInspectorContent() {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task) {
      closeInspector();
      return;
    }

    var hasCustomImg = !!task.imageData;

    syncEditModeUi();
    var bigCard = mountScaledCardInSlot(elModalSlot, buildCardMarkup(task));
    if (bigCard) {
      syncCardClipVars(bigCard);
      attachSimeySpring(bigCard, 3.8);
      if (state.editMode) attachInspectorCropHandlers(bigCard, task);
    }

    if (elModalTitleInput) elModalTitleInput.value = task.title || '';
    if (elModalCategoryPicker) {
      elModalCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-element') === task.element);
      });
    }
    if (elModalRaritySelect) {
      elModalRaritySelect.value = String(task.rarity || 1);
      syncEffortSliderUi(elModalRaritySelect, elModalRarityLabel);
    }
    if (elModalDeckSelect) elModalDeckSelect.value = getDeckById(task.deckId) ? task.deckId : '';
    if (elModalDueDateInput) elModalDueDateInput.value = task.dueDate || '';
    syncDueClearBtn(elModalDueDateInput, elModalClearDueBtn);
    if (elModalFolderInput) elModalFolderInput.value = task.folderPath || '';
    syncOpenFolderBtnState(elModalFolderInput, elModalOpenFolderBtn);
    if (elViewOpenFolderBtn) {
      elViewOpenFolderBtn.hidden = !(task.folderPath && task.folderPath.trim());
    }

    if (elModalUploadBtn) {
      var btnSpan = elModalUploadBtn.querySelector('span');
      if (btnSpan) btnSpan.textContent = hasCustomImg ? '🖼 Ändern' : '🖼 Bild';
    }
    if (elModalPreviewChip) elModalPreviewChip.hidden = !hasCustomImg;
    if (elModalPreviewThumb) elModalPreviewThumb.src = hasCustomImg ? task.imageData : '';

    if (elModalFitBtn) {
      elModalFitBtn.textContent = task.imageFit === 'contain' ? '⤢ Ganzes Motiv' : '⤢ Füllen';
      elModalFitBtn.disabled = !hasCustomImg;
    }
    if (elCropControls) elCropControls.hidden = !hasCustomImg;
    if (hasCustomImg) applyCropVars(task);

    if (elModalSubtasksList) {
      var draftList = (task.moves ? task.moves.slice(0, MAX_SUBTASKS) : []).map(function (m) {
        return {
          id: m.id,
          title: m.title || '',
          desc: m.desc || '',
          power: m.power || 30,
          done: !!m.done,
          xpAwarded: !!m.xpAwarded
        };
      });
      if (draftList.length === 0) {
        draftList.push({ title: '', desc: '', power: 30, done: false });
      } else if (draftList.length < MAX_SUBTASKS && isSubtaskFilled(draftList[draftList.length - 1])) {
        draftList.push({ title: '', desc: '', power: 30, done: false });
      }
      elModalSubtasksList.innerHTML = '';
      for (var i = 0; i < draftList.length; i++) {
        appendModalSubtaskRow(task, draftList, i);
      }
    }
  }

  // Upload-, Drag&Drop- & Paste-Handler
  elPickImgBtn.addEventListener('click', function () { elTaskImgInput.click(); });
  elTaskImgInput.addEventListener('change', function () {
    if (elTaskImgInput.files && elTaskImgInput.files[0]) {
      processImageFile(elTaskImgInput.files[0], setPendingImage);
    }
  });
  elClearImgBtn.addEventListener('click', function () { setPendingImage(null, null); });

  elForgeDropzone.addEventListener('dragover', function (e) {
    e.preventDefault();
    elForgeDropzone.classList.add('is-dragover');
  });
  elForgeDropzone.addEventListener('dragleave', function () {
    elForgeDropzone.classList.remove('is-dragover');
  });
  elForgeDropzone.addEventListener('drop', function (e) {
    e.preventDefault();
    elForgeDropzone.classList.remove('is-dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0], setPendingImage);
    }
  });

  document.addEventListener('paste', function (e) {
    if (!e.clipboardData || !e.clipboardData.items) return;
    for (var i = 0; i < e.clipboardData.items.length; i++) {
      var item = e.clipboardData.items[i];
      if (item.type && item.type.indexOf('image/') === 0) {
        var file = item.getAsFile();
        if (file) {
          processImageFile(file, function (dataUrl, palette) {
            if (!elModal.hidden && state.selectedTaskId && state.editMode) {
              var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
              if (task) {
                task.imageData = dataUrl;
                task.palette = palette;
                saveState();
                renderGrid();
                renderInspectorContent();
              }
            } else {
              setPendingImage(dataUrl, palette);
            }
          });
          break;
        }
      }
    }
  });

  if (elForgeZoomSlider) {
    elForgeZoomSlider.addEventListener('input', function () {
      state.pendingImageZoom = parseFloat(elForgeZoomSlider.value) || 1;
      syncForgeCropUi();
    });
  }
  if (elForgePanXSlider) {
    elForgePanXSlider.addEventListener('input', function () {
      state.pendingImageOffsetX = parseInt(elForgePanXSlider.value, 10) || 0;
      syncForgeCropUi();
    });
  }
  if (elForgePanYSlider) {
    elForgePanYSlider.addEventListener('input', function () {
      state.pendingImageOffsetY = parseInt(elForgePanYSlider.value, 10) || 0;
      syncForgeCropUi();
    });
  }
  if (elForgeCropResetBtn) {
    elForgeCropResetBtn.addEventListener('click', function () {
      state.pendingImageZoom = 1;
      state.pendingImageOffsetX = 0;
      state.pendingImageOffsetY = 0;
      syncForgeCropUi();
    });
  }
  if (elForgeFitBtn) {
    elForgeFitBtn.addEventListener('click', function () {
      state.pendingImageFit = state.pendingImageFit === 'contain' ? 'cover' : 'contain';
      renderForgePreview();
      syncForgeCropUi();
    });
  }

  function syncEffortSliderUi(rangeEl, labelEl) {
    if (!rangeEl) return;
    var lvl = Math.max(1, Math.min(6, parseInt(rangeEl.value, 10) || 1));
    rangeEl.value = String(lvl);
    updateSkbRangeFill(rangeEl);
    if (labelEl) {
      var rMeta = Engine.RARITIES[lvl] || Engine.RARITIES[1];
      labelEl.textContent = lvl + ' · ' + rMeta.name;
    }
  }

  function syncDueClearBtn(inputEl, btnEl) {
    if (btnEl) btnEl.hidden = !(inputEl && inputEl.value);
  }

  if (elInputTitle) elInputTitle.addEventListener('input', renderForgePreview);
  if (elOverride) {
    var onForgeRarityChange = function () {
      syncEffortSliderUi(elOverride, elForgeRarityLabel);
      renderForgePreview();
    };
    elOverride.addEventListener('input', onForgeRarityChange);
    elOverride.addEventListener('change', onForgeRarityChange);
  }
  if (elInputDueDate) {
    var onForgeDueChange = function () {
      syncDueClearBtn(elInputDueDate, elForgeClearDueBtn);
      renderForgePreview();
    };
    elInputDueDate.addEventListener('input', onForgeDueChange);
    elInputDueDate.addEventListener('change', onForgeDueChange);
  }
  if (elForgeClearDueBtn && elInputDueDate) {
    elForgeClearDueBtn.addEventListener('click', function () {
      elInputDueDate.value = '';
      syncDueClearBtn(elInputDueDate, elForgeClearDueBtn);
      renderForgePreview();
    });
  }

  if (elForgeCategoryPicker) {
    elForgeCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.forgeElement = btn.getAttribute('data-element') || 'grafik';
        elForgeCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderForgePreview();
      });
    });
  }

  elForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var title = elInputTitle.value.trim();
    if (!title) return;

    if (state.editingTaskId) {
      var editTask = state.tasks.find(function (t) { return t.id === state.editingTaskId; });
      if (editTask) {
        editTask.title = title;
        editTask.folderPath = elInputFolder ? elInputFolder.value.trim() : '';
        editTask.element = Engine.ELEMENTS[state.forgeElement] ? state.forgeElement : 'grafik';
        editTask.deckId = elForgeDeckSelect ? elForgeDeckSelect.value : getDefaultDeckId();
        editTask.dueDate = elInputDueDate ? (elInputDueDate.value || '') : '';
        Engine.applyRarityToTask(editTask, elOverride ? elOverride.value : '1');
        editTask.imageData = state.pendingImageData || null;
        editTask.palette = state.pendingImagePalette || null;
        editTask.imageFit = state.pendingImageFit || 'cover';
        editTask.imageZoom = typeof state.pendingImageZoom === 'number' ? state.pendingImageZoom : 1;
        editTask.imageOffsetX = typeof state.pendingImageOffsetX === 'number' ? state.pendingImageOffsetX : 0;
        editTask.imageOffsetY = typeof state.pendingImageOffsetY === 'number' ? state.pendingImageOffsetY : 0;

        var rebuiltMoves = [];
        for (var mi = 0; mi < state.forgeSubtasks.length; mi++) {
          var sm = state.forgeSubtasks[mi];
          if (!sm) continue;
          var smTitle = (sm.title || '').trim();
          var smDesc = (sm.desc || '').trim();
          if (!smTitle && !smDesc) continue;
          rebuiltMoves.push({
            id: sm.id || ('m-' + (rebuiltMoves.length + 1)),
            title: smTitle || ('Schritt ' + (rebuiltMoves.length + 1)),
            desc: smDesc,
            power: Math.max(10, Math.min(500, parseInt(sm.power, 10) || 30)),
            done: !!sm.done
          });
        }
        editTask.moves = rebuiltMoves;
        var totalMovePower = rebuiltMoves.reduce(function (acc, mv) { return acc + (mv.power || 0); }, 0);
        editTask.hp = rebuiltMoves.length ? Math.max(30, Math.round(totalMovePower / 10) * 10) : 50;

        saveState();
        renderGrid();
      }
      setForgeOpen(false);
      return;
    }

    var newCard = Engine.createManualTaskCard({
      title: title,
      summary: '',
      element: state.forgeElement,
      rarity: elOverride ? elOverride.value : '1',
      moves: state.forgeSubtasks,
      folderPath: elInputFolder ? elInputFolder.value.trim() : '',
      deckId: elForgeDeckSelect ? elForgeDeckSelect.value : getDefaultDeckId(),
      imageData: state.pendingImageData,
      imageFit: state.pendingImageFit || 'cover',
      imageZoom: state.pendingImageZoom,
      imageOffsetX: state.pendingImageOffsetX,
      imageOffsetY: state.pendingImageOffsetY,
      palette: state.pendingImagePalette
    });
    newCard.dueDate = elInputDueDate ? (elInputDueDate.value || '') : '';
    state.tasks.unshift(newCard);
    state.newestTaskId = newCard.id;
    state.filterStatus = 'open';
    syncTabButtons();
    saveState();
    renderGrid();

    resetForgeForm();
    setForgeOpen(false);
  });

  if (elForgeDeleteBtn) {
    elForgeDeleteBtn.addEventListener('click', function () {
      if (!state.editingTaskId) return;
      var delId = state.editingTaskId;
      state.tasks = state.tasks.filter(function (t) { return t.id !== delId; });
      state.stagedDiscardIds = (state.stagedDiscardIds || []).filter(function (id) { return id !== delId; });
      saveState();
      renderGrid();
      setForgeOpen(false);
    });
  }

  function syncTabButtons() {
    document.querySelectorAll('.deck-tab').forEach(function (tab) {
      var active = tab.getAttribute('data-status') === state.filterStatus;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    if (elArchiveStrap) {
      var isArch = state.filterStatus === 'archive';
      elArchiveStrap.classList.toggle('is-open', isArch);
      elArchiveStrap.setAttribute('aria-pressed', isArch ? 'true' : 'false');
    }
  }

  var archiveAnimTimer = null;

  function openArchiveAnimated() {
    clearTimeout(archiveAnimTimer);
    if (!elDeckWorkspace) {
      state.filterStatus = 'archive';
      syncTabButtons();
      renderGrid();
      return;
    }
    elDeckWorkspace.classList.remove('is-archive-closing', 'is-archive-entering', 'is-workspace-entering', 'is-workspace-leaving', 'has-archive-preview');
    if (elArchiveStrap) {
      elArchiveStrap.classList.add('is-open');
      elArchiveStrap.setAttribute('aria-pressed', 'true');
    }
    if (state.filterStatus !== 'archive') {
      void elDeckWorkspace.offsetWidth;
      elDeckWorkspace.classList.add('is-workspace-leaving');
      archiveAnimTimer = setTimeout(function () {
        if (!elDeckWorkspace) return;
        elDeckWorkspace.classList.remove('is-workspace-leaving');
        state.filterStatus = 'archive';
        syncTabButtons();
        renderGrid();
        void elDeckWorkspace.offsetWidth;
        elDeckWorkspace.classList.add('is-archive-entering');
        archiveAnimTimer = setTimeout(function () {
          if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-archive-entering');
        }, 360);
      }, 210);
      return;
    }
    state.filterStatus = 'archive';
    syncTabButtons();
    renderGrid();
    void elDeckWorkspace.offsetWidth;
    elDeckWorkspace.classList.add('is-archive-entering');
    archiveAnimTimer = setTimeout(function () {
      if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-archive-entering');
    }, 360);
  }

  function closeArchiveAnimated(onDone) {
    if (elArchiveMonthPopover) elArchiveMonthPopover.hidden = true;
    if (elDeckWorkspace) elDeckWorkspace.classList.remove('has-archive-preview');
    if (state.filterStatus !== 'archive' || !elDeckWorkspace) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    clearTimeout(archiveAnimTimer);
    if (elArchiveStrap) {
      elArchiveStrap.classList.remove('is-open');
      elArchiveStrap.setAttribute('aria-pressed', 'false');
    }
    elDeckWorkspace.classList.remove('is-archive-entering', 'is-workspace-entering', 'is-workspace-leaving');
    elDeckWorkspace.classList.add('is-archive-closing');
    archiveAnimTimer = setTimeout(function () {
      if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-archive-closing');
      if (typeof onDone === 'function') onDone();
      if (elDeckWorkspace && state.filterStatus !== 'archive') {
        void elDeckWorkspace.offsetWidth;
        elDeckWorkspace.classList.add('is-workspace-entering');
        archiveAnimTimer = setTimeout(function () {
          if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-workspace-entering');
        }, 360);
      }
    }, 235);
  }

  var archiveStrapShakeTimer = null;

  function shakeArchiveStrap() {
    if (!elArchiveStrap) return;
    clearTimeout(archiveStrapShakeTimer);
    elArchiveStrap.classList.remove('is-shaking');
    void elArchiveStrap.offsetWidth;
    elArchiveStrap.classList.add('is-shaking');
    archiveStrapShakeTimer = setTimeout(function () {
      if (elArchiveStrap) elArchiveStrap.classList.remove('is-shaking');
    }, 460);
  }

  if (elArchiveSearchInput) {
    elArchiveSearchInput.addEventListener('input', function () {
      state.archiveSearchQuery = elArchiveSearchInput.value || '';
      if (elArchiveSearchClear) elArchiveSearchClear.hidden = !state.archiveSearchQuery;
      if (state.filterStatus === 'archive') renderGrid();
    });
  }

  if (elArchiveSearchClear) {
    elArchiveSearchClear.addEventListener('click', function () {
      state.archiveSearchQuery = '';
      if (elArchiveSearchInput) {
        elArchiveSearchInput.value = '';
        elArchiveSearchInput.focus();
      }
      elArchiveSearchClear.hidden = true;
      if (state.filterStatus === 'archive') renderGrid();
    });
  }

  if (elArchiveMonthBtn && elArchiveMonthPopover) {
    elArchiveMonthBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var nextHidden = !elArchiveMonthPopover.hidden;
      elArchiveMonthPopover.hidden = nextHidden;
      elArchiveMonthBtn.setAttribute('aria-expanded', String(!nextHidden));
    });
    elArchiveMonthPopover.addEventListener('click', function (ev) {
      var opt = ev.target.closest('.archive-month-option[data-month]');
      if (!opt) return;
      state.archiveMonthFilter = opt.getAttribute('data-month') || 'all';
      elArchiveMonthPopover.hidden = true;
      elArchiveMonthBtn.setAttribute('aria-expanded', 'false');
      if (state.filterStatus === 'archive') renderGrid();
    });
  }

  document.addEventListener('click', function (ev) {
    if (elArchiveMonthPopover && !elArchiveMonthPopover.hidden && !ev.target.closest('#archive-banner-tools')) {
      elArchiveMonthPopover.hidden = true;
      if (elArchiveMonthBtn) elArchiveMonthBtn.setAttribute('aria-expanded', 'false');
    }
  });

  document.querySelectorAll('.deck-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var nextStatus = tab.getAttribute('data-status');
      if (state.filterStatus === 'archive' && nextStatus !== 'archive') {
        closeArchiveAnimated(function () {
          state.filterStatus = nextStatus;
          syncTabButtons();
          renderGrid();
        });
        return;
      }
      state.filterStatus = nextStatus;
      syncTabButtons();
      renderGrid();
    });
  });

  if (elArchiveStrap) {
    elArchiveStrap.addEventListener('click', function () {
      if (state.filterStatus === 'archive') {
        closeArchiveAnimated(function () {
          state.filterStatus = 'open';
          syncTabButtons();
          renderGrid();
        });
      } else {
        openArchiveAnimated();
      }
    });
  }

  var MOBILE_ELEMENT_LABELS = {
    all: 'Alle',
    grafik: 'Grafik',
    web: 'Web',
    print: 'Print',
    orga: 'Orga'
  };

  function closeMobileDockPopovers() {
    if (elDockCatMobileSeg) elDockCatMobileSeg.classList.remove('is-mobile-open');
    if (elDockEffortMobileSeg) elDockEffortMobileSeg.classList.remove('is-mobile-open');
    if (elMobileCatBtn) elMobileCatBtn.setAttribute('aria-expanded', 'false');
    if (elMobileEffortBtn) elMobileEffortBtn.setAttribute('aria-expanded', 'false');
  }

  function syncMobileFilterTriggers() {
    if (elMobileCatBtn) {
      var elKey = state.filterElement || 'all';
      elMobileCatBtn.textContent = MOBILE_ELEMENT_LABELS[elKey] || 'Alle';
      elMobileCatBtn.classList.toggle('is-filtered', elKey !== 'all');
    }
    if (elMobileEffortBadge) {
      var isAllEff = state.filterRarity === 'all' || !state.filterRarity || state.filterRarity === '0';
      elMobileEffortBadge.textContent = isAllEff ? 'Alle' : String(state.filterRarity);
      elMobileEffortBadge.classList.toggle('is-filtered', !isAllEff);
    }
  }

  if (elMobileCatBtn) {
    elMobileCatBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var willOpen = elDockCatMobileSeg && !elDockCatMobileSeg.classList.contains('is-mobile-open');
      closeMobileDockPopovers();
      if (willOpen && elDockCatMobileSeg) {
        elDockCatMobileSeg.classList.add('is-mobile-open');
        elMobileCatBtn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  if (elMobileEffortBtn) {
    elMobileEffortBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var willOpen = elDockEffortMobileSeg && !elDockEffortMobileSeg.classList.contains('is-mobile-open');
      closeMobileDockPopovers();
      if (willOpen && elDockEffortMobileSeg) {
        elDockEffortMobileSeg.classList.add('is-mobile-open');
        elMobileEffortBtn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  document.addEventListener('click', function (ev) {
    if (ev.target && ev.target.closest && ev.target.closest('.skb-dock-filters')) return;
    closeMobileDockPopovers();
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      closeMobileDockPopovers();
    }
  });

  document.querySelectorAll('#element-filters .filter-pill').forEach(function (pill) {
    pill.addEventListener('click', function () {
      state.filterElement = pill.getAttribute('data-element');
      document.querySelectorAll('#element-filters .filter-pill').forEach(function (p) {
        p.classList.toggle('is-active', p === pill);
      });
      syncMobileFilterTriggers();
      closeMobileDockPopovers();
      renderGrid();
    });
  });

  function buildEffortSliderShape(x0, y0, x1, y1, r, ex1, ey1, ey2, er, f) {
    var eyTop = Math.max(y0, Math.min(ey1, y1 - 8));
    var eyBot = Math.max(eyTop + 8, Math.min(ey2, y1));
    var earR = Math.min(er, (eyBot - eyTop) * 0.45, Math.max(1, (ex1 - x1) * 0.48));
    if (ex1 <= x1 + 0.5) {
      return [
        'M', x0 + r, y0,
        'L', x1 - r, y0,
        'A', r, r, 0, 0, 1, x1, y0 + r,
        'L', x1, y1 - r,
        'A', r, r, 0, 0, 1, x1 - r, y1,
        'L', x0 + r, y1,
        'A', r, r, 0, 0, 1, x0, y1 - r,
        'L', x0, y0 + r,
        'A', r, r, 0, 0, 1, x0 + r, y0,
        'Z'
      ].join(' ');
    }
    var flushTop = eyTop <= y0 + r + 1;
    var flushBot = eyBot >= y1 - r - 1;
    var d = ['M', x0 + r, y0];
    if (flushTop) {
      d.push('L', ex1 - earR, y0, 'A', earR, earR, 0, 0, 1, ex1, y0 + earR);
    } else {
      var ft = Math.min(f, Math.max(0, (eyTop - (y0 + r)) * 0.85), Math.max(0, (ex1 - earR) - x1));
      d.push(
        'L', x1 - r, y0,
        'A', r, r, 0, 0, 1, x1, y0 + r,
        'L', x1, eyTop - ft
      );
      if (ft > 0.2) {
        d.push('A', ft, ft, 0, 0, 0, x1 + ft, eyTop);
      }
      d.push('L', ex1 - earR, eyTop, 'A', earR, earR, 0, 0, 1, ex1, eyTop + earR);
    }
    d.push('L', ex1, eyBot - earR);
    if (flushBot) {
      d.push('A', earR, earR, 0, 0, 1, ex1 - earR, y1);
    } else {
      var fb = Math.min(f, Math.max(0, ((y1 - r) - eyBot) * 0.85), Math.max(0, (ex1 - earR) - x1));
      d.push(
        'A', earR, earR, 0, 0, 1, ex1 - earR, eyBot,
        'L', x1 + fb, eyBot
      );
      if (fb > 0.2) {
        d.push('A', fb, fb, 0, 0, 0, x1, eyBot + fb);
      }
      d.push('L', x1, y1 - r, 'A', r, r, 0, 0, 1, x1 - r, y1);
    }
    d.push(
      'L', x0 + r, y1,
      'A', r, r, 0, 0, 1, x0, y1 - r,
      'L', x0, y0 + r,
      'A', r, r, 0, 0, 1, x0 + r, y0,
      'Z'
    );
    return d.join(' ');
  }

  function getEffortEarTarget(numVal) {
    var v = Math.max(0, Math.min(6, Number(numVal) || 0));
    if (v === 0) return { ey1: 0, ey2: 46, earW: 28 };
    if (v === 6) return { ey1: 166, ey2: 214, earW: 20 };
    var cy = 22 + v * 27;
    return { ey1: cy - 16.5, ey2: cy + 27.5, earW: 20 };
  }

  function applyEffortSvgPaths(ey1, ey2, earW) {
    if (!elEffortSvgOutline || !elEffortSvgSkirt || !elEffortSvgFace) return;
    elEffortSvgOutline.setAttribute('d', buildEffortSliderShape(0, 0, 48, 214, 10, 48 + earW, ey1, ey2, 9, 7));
    elEffortSvgSkirt.setAttribute('d', buildEffortSliderShape(2.5, 2.5, 45.5, 208, 7.5, 48 + earW - 2.5, ey1 + 2.5, ey2 - 6, 6.5, 7));
    elEffortSvgFace.setAttribute('d', buildEffortSliderShape(2.5, 2.5, 45.5, 200, 7.5, 48 + earW - 2.5, ey1 + 2.5, ey2 - 14, 6.5, 7));
  }

  var effortSvgAnim = {
    initialized: false,
    ey1: 0, ey2: 46, earW: 28,
    vEy1: 0, vEy2: 0, vEarW: 0,
    tEy1: 0, tEy2: 46, tEarW: 28,
    rafId: 0
  };

  function stepEffortSvgSpring() {
    effortSvgAnim.rafId = 0;
    var stiffness = 0.30;
    var damping = 0.50;
    effortSvgAnim.vEy1 = (effortSvgAnim.vEy1 + (effortSvgAnim.tEy1 - effortSvgAnim.ey1) * stiffness) * damping;
    effortSvgAnim.vEy2 = (effortSvgAnim.vEy2 + (effortSvgAnim.tEy2 - effortSvgAnim.ey2) * stiffness) * damping;
    effortSvgAnim.vEarW = (effortSvgAnim.vEarW + (effortSvgAnim.tEarW - effortSvgAnim.earW) * stiffness) * damping;
    effortSvgAnim.ey1 += effortSvgAnim.vEy1;
    effortSvgAnim.ey2 += effortSvgAnim.vEy2;
    effortSvgAnim.earW += effortSvgAnim.vEarW;

    var done =
      Math.abs(effortSvgAnim.tEy1 - effortSvgAnim.ey1) < 0.08 && Math.abs(effortSvgAnim.vEy1) < 0.08 &&
      Math.abs(effortSvgAnim.tEy2 - effortSvgAnim.ey2) < 0.08 && Math.abs(effortSvgAnim.vEy2) < 0.08 &&
      Math.abs(effortSvgAnim.tEarW - effortSvgAnim.earW) < 0.08 && Math.abs(effortSvgAnim.vEarW) < 0.08;

    if (done) {
      effortSvgAnim.ey1 = effortSvgAnim.tEy1;
      effortSvgAnim.ey2 = effortSvgAnim.tEy2;
      effortSvgAnim.earW = effortSvgAnim.tEarW;
      effortSvgAnim.vEy1 = 0;
      effortSvgAnim.vEy2 = 0;
      effortSvgAnim.vEarW = 0;
      applyEffortSvgPaths(effortSvgAnim.ey1, effortSvgAnim.ey2, effortSvgAnim.earW);
      return;
    }
    applyEffortSvgPaths(effortSvgAnim.ey1, effortSvgAnim.ey2, effortSvgAnim.earW);
    if (typeof requestAnimationFrame === 'function') {
      effortSvgAnim.rafId = requestAnimationFrame(stepEffortSvgSpring);
    }
  }

  function updateEffortSliderSvg(numVal, immediate) {
    if (!elEffortSvgOutline || !elEffortSvgSkirt || !elEffortSvgFace) return;
    var tgt = getEffortEarTarget(numVal);
    effortSvgAnim.tEy1 = tgt.ey1;
    effortSvgAnim.tEy2 = tgt.ey2;
    effortSvgAnim.tEarW = tgt.earW;

    if (immediate || !effortSvgAnim.initialized || typeof requestAnimationFrame !== 'function') {
      if (effortSvgAnim.rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(effortSvgAnim.rafId);
        effortSvgAnim.rafId = 0;
      }
      effortSvgAnim.initialized = true;
      effortSvgAnim.ey1 = tgt.ey1;
      effortSvgAnim.ey2 = tgt.ey2;
      effortSvgAnim.earW = tgt.earW;
      effortSvgAnim.vEy1 = 0;
      effortSvgAnim.vEy2 = 0;
      effortSvgAnim.vEarW = 0;
      applyEffortSvgPaths(tgt.ey1, tgt.ey2, tgt.earW);
      return;
    }

    if (!effortSvgAnim.rafId) {
      effortSvgAnim.rafId = requestAnimationFrame(stepEffortSvgSpring);
    }
  }

  function syncRarityFilterUI() {
    syncMobileFilterTriggers();
    if (!elRarityFilter) return;
    var valStr = state.filterRarity === 'all' ? '0' : String(state.filterRarity || '0');
    elRarityFilter.value = valStr;
    var numVal = Math.max(0, Math.min(6, Number(valStr) || 0));
    elRarityFilter.style.setProperty('--pct', ((numVal / 6) * 100) + '%');
    if (elRarityFilter.parentElement) {
      elRarityFilter.parentElement.querySelectorAll('.dock-effort-ticks span[data-rarity-val]').forEach(function (tick) {
        tick.classList.toggle('is-active', tick.getAttribute('data-rarity-val') === valStr);
      });
    }
    updateEffortSliderSvg(numVal, false);
  }

  if (elRarityFilter) {
    var onRaritySliderChange = function () {
      var raw = String(elRarityFilter.value || '0');
      state.filterRarity = raw === '0' ? 'all' : raw;
      syncRarityFilterUI();
      renderGrid();
    };
    elRarityFilter.addEventListener('input', onRaritySliderChange);
    elRarityFilter.addEventListener('change', onRaritySliderChange);
    if (elRarityFilter.parentElement) {
      elRarityFilter.parentElement.querySelectorAll('.dock-effort-ticks span[data-rarity-val]').forEach(function (tick) {
        tick.addEventListener('click', function () {
          var v = tick.getAttribute('data-rarity-val');
          state.filterRarity = v === '0' ? 'all' : v;
          syncRarityFilterUI();
          renderGrid();
        });
      });
    }
    var effortWrap = elRarityFilter.closest('.rarity-filter-wrap');
    if (effortWrap) {
      var lastEffortWheelTs = 0;
      effortWrap.addEventListener('wheel', function (e) {
        if (!e || typeof e.deltaY !== 'number' || e.deltaY === 0) return;
        e.preventDefault();
        var now = Date.now();
        if (now - lastEffortWheelTs < 65) return;
        lastEffortWheelTs = now;
        var curVal = state.filterRarity === 'all' ? 0 : Math.max(0, Math.min(6, Number(state.filterRarity) || 0));
        var dir = e.deltaY > 0 ? 1 : -1;
        var nextVal = Math.max(0, Math.min(6, curVal + dir));
        if (nextVal !== curVal) {
          state.filterRarity = nextVal === 0 ? 'all' : String(nextVal);
          syncRarityFilterUI();
          renderGrid();
          if (typeof playButtonClickSound === 'function') playButtonClickSound();
        }
      }, { passive: false });
    }
    var initVal = state.filterRarity === 'all' ? 0 : Math.max(0, Math.min(6, Number(state.filterRarity) || 0));
    updateEffortSliderSvg(initVal, true);
    syncRarityFilterUI();
  }

  function syncDemoModeButtonUi() {
    if (!elResetBtn) return;
    var titleText = isDemoPreviewMode ? 'Beispiel-Deck beenden' : 'Beispiel-Deck';
    var descText = isDemoPreviewMode
      ? 'Beendet den Beispiel-Modus und lädt deinen Stand zurück'
      : 'Erstellt ein Beispieldeck zu Testzwecken';
    elResetBtn.setAttribute('data-hover-title', titleText);
    elResetBtn.setAttribute('data-hover-desc', descText);
    elResetBtn.title = titleText;
    elResetBtn.setAttribute('aria-label', titleText);
    elResetBtn.setAttribute('aria-pressed', String(isDemoPreviewMode));
    elResetBtn.classList.toggle('is-active', isDemoPreviewMode);
    if (hoveredDevMenuBtn === elResetBtn) updateDevMenuHoverInfo(elResetBtn);
  }

  elResetBtn.addEventListener('click', function () {
    if (!isDemoPreviewMode) {
      preDemoLocalSnapshot = JSON.parse(JSON.stringify(getCloudSnapshot()));
      isDemoPreviewMode = true;
      state.decks = createStarterDecks();
      state.activeDeckId = 'all';
      state.stagedDiscardIds = [];
      state.gridOrder = (window.CUECARDS_DEMO_PRESET && Array.isArray(window.CUECARDS_DEMO_PRESET.gridOrder))
        ? window.CUECARDS_DEMO_PRESET.gridOrder.slice()
        : [];
      state.tasks = createStarterDeck();
      state.account = Progression.createDefaultAccount();
      state.account.hydration = 20;
      state.account.lastHydrationTs = Date.now();

      state.filterStatus = 'open';
      state.filterElement = 'all';
      state.filterRarity = 'all';
      syncRarityFilterUI();
      syncTabButtons();
      document.querySelectorAll('#element-filters .filter-pill').forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-element') === 'all');
      });
      hideEnergyCardPop(true);
      syncDemoModeButtonUi();
      populateDeckSelects();
      renderProjectDeckBar();
      renderGrid();
      updateHeaderStats();
      updateHydrationUi();
      if (isBagOpen()) renderItemsModal();
      showToast('↺ Beispiel-Deck aktiv (Sync pausiert · Erneut klicken zum Beenden)', false);
      return;
    }

    isDemoPreviewMode = false;
    syncDemoModeButtonUi();
    var fallbackSnap = preDemoLocalSnapshot;
    preDemoLocalSnapshot = null;

    var cloudSt = window.BreuerCloud ? window.BreuerCloud.getStatus() : null;
    if (cloudSt && cloudSt.isLoggedIn && window.BreuerCloud) {
      window.BreuerCloud.pullFromCloud().then(function (ok) {
        if (ok) {
          showToast('✓ Gesyncter Cloud-Stand wiederhergestellt!', false);
        } else if (fallbackSnap) {
          applyCloudSnapshot(fallbackSnap);
          showToast('✓ Vorheriger Stand wiederhergestellt!', false);
        }
      });
    } else if (fallbackSnap) {
      applyCloudSnapshot(fallbackSnap);
      showToast('✓ Vorheriger lokaler Stand wiederhergestellt!', false);
    }
  });

  // Inspektor Events
  if (elModalRaritySelect) {
    var onModalRarityChange = function () {
      syncEffortSliderUi(elModalRaritySelect, elModalRarityLabel);
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      if (!task) return;
      Engine.applyRarityToTask(task, elModalRaritySelect.value);
      saveState();
      renderGrid();
      renderInspectorContent();
    };
    elModalRaritySelect.addEventListener('input', onModalRarityChange);
    elModalRaritySelect.addEventListener('change', onModalRarityChange);
  }

  elModalUploadBtn.addEventListener('click', function () { elModalImgInput.click(); });
  elModalImgInput.addEventListener('change', function () {
    if (elModalImgInput.files && elModalImgInput.files[0]) {
      processImageFile(elModalImgInput.files[0], function (dataUrl, palette) {
        var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
        if (!task) return;
        task.imageData = dataUrl;
        task.palette = palette;
        task.imageZoom = 1;
        task.imageOffsetX = 0;
        task.imageOffsetY = 0;
        elModalImgInput.value = '';
        saveState();
        renderGrid();
        renderInspectorContent();
      });
    }
  });

  elZoomSlider.addEventListener('input', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task || !task.imageData) return;
    task.imageZoom = parseFloat(elZoomSlider.value) || 1;
    applyCropVars(task);
    saveState();
  });

  elPanXSlider.addEventListener('input', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task || !task.imageData) return;
    task.imageOffsetX = parseInt(elPanXSlider.value, 10) || 0;
    applyCropVars(task);
    saveState();
  });

  elPanYSlider.addEventListener('input', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task || !task.imageData) return;
    task.imageOffsetY = parseInt(elPanYSlider.value, 10) || 0;
    applyCropVars(task);
    saveState();
  });

  elCropResetBtn.addEventListener('click', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task || !task.imageData) return;
    task.imageZoom = 1;
    task.imageOffsetX = 0;
    task.imageOffsetY = 0;
    applyCropVars(task);
    saveState();
  });

  elModalFitBtn.addEventListener('click', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task || !task.imageData) return;
    task.imageFit = task.imageFit === 'contain' ? 'cover' : 'contain';
    saveState();
    renderGrid();
    renderInspectorContent();
  });

  elModalResetImgBtn.addEventListener('click', function () {
    var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
    if (!task) return;
    task.imageData = null;
    task.imageFit = 'cover';
    task.imageZoom = 1;
    task.imageOffsetX = 0;
    task.imageOffsetY = 0;
    task.palette = null;
    saveState();
    renderGrid();
    renderInspectorContent();
  });

  elModalSlot.addEventListener('click', function (e) {
    var checkBtn = e.target.closest('.move-check-btn');
    if (!checkBtn || !state.selectedTaskId) return;
    e.stopPropagation();
    var moveRow = checkBtn.closest('.move-row');
    if (!moveRow) return;
    toggleMove(state.selectedTaskId, moveRow.getAttribute('data-move-id'), checkBtn);
  });

  elModalBackdrop.addEventListener('click', closeInspector);
  elModalClose.addEventListener('click', closeInspector);

  var elDevMenuInfoTitle = document.getElementById('dev-menu-info-title');
  var elDevMenuInfoDesc = document.getElementById('dev-menu-info-desc');
  var hoveredDevMenuBtn = null;

  function updateDevMenuHoverInfo(btn) {
    if (!elDevMenuInfoTitle || !elDevMenuInfoDesc) return;
    if (btn && btn.getAttribute) {
      elDevMenuInfoTitle.textContent = btn.getAttribute('data-hover-title') || 'Einstellungen';
      elDevMenuInfoDesc.textContent = btn.getAttribute('data-hover-desc') || '';
    } else {
      elDevMenuInfoTitle.textContent = 'Einstellungen';
      elDevMenuInfoDesc.textContent = 'Fahre über einen Button für Details';
    }
  }

  var devOptionsUnlocked = false;

  function syncDevOptionsUi() {
    if (elDevOptionsBtn) {
      elDevOptionsBtn.classList.toggle('is-active', devOptionsUnlocked);
      elDevOptionsBtn.setAttribute('aria-pressed', String(devOptionsUnlocked));
      elDevOptionsBtn.setAttribute(
        'data-hover-desc',
        devOptionsUnlocked
          ? 'Entwickler-Optionen freigeschaltet'
          : 'Entwickler-Funktionen per Passwort freischalten'
      );
      if (hoveredDevMenuBtn === elDevOptionsBtn) updateDevMenuHoverInfo(elDevOptionsBtn);
    }
    if (elDevMenuPopover) {
      elDevMenuPopover.querySelectorAll('.dev-option-btn').forEach(function (btn) {
        btn.hidden = !devOptionsUnlocked;
      });
    }
    if (devOptionsUnlocked && elDevPassBar) {
      elDevPassBar.hidden = true;
    }
  }

  function setDevMenuOpen(open) {
    if (!elDevMenuPopover || !elDevMenuBtn) return;
    var next = !!open;
    elDevMenuPopover.hidden = !next;
    elDevMenuBtn.classList.toggle('is-active', next);
    elDevMenuBtn.setAttribute('aria-expanded', String(next));
    if (!next) {
      hoveredDevMenuBtn = null;
      updateDevMenuHoverInfo(null);
      if (elDevPassBar) elDevPassBar.hidden = true;
      if (elDevPassInput) {
        elDevPassInput.value = '';
        elDevPassInput.classList.remove('is-error');
      }
    }
  }

  if (elDevMenuBtn && elDevMenuPopover) {
    elDevMenuPopover.querySelectorAll('.dev-menu-icon-btn').forEach(function (btn) {
      btn.addEventListener('mouseenter', function () {
        hoveredDevMenuBtn = btn;
        updateDevMenuHoverInfo(btn);
      });
      btn.addEventListener('focus', function () {
        hoveredDevMenuBtn = btn;
        updateDevMenuHoverInfo(btn);
      });
    });
    elDevMenuPopover.addEventListener('mouseleave', function () {
      hoveredDevMenuBtn = null;
      updateDevMenuHoverInfo(null);
    });
    elDevMenuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setDevMenuOpen(elDevMenuPopover.hidden);
    });
    document.addEventListener('click', function (e) {
      if (!elDevMenuPopover.hidden && elDevMenuWrap && !elDevMenuWrap.contains(e.target)) {
        setDevMenuOpen(false);
      }
    });
  }

  if (elDevOptionsBtn) {
    elDevOptionsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (devOptionsUnlocked) {
        devOptionsUnlocked = false;
        syncDevOptionsUi();
        return;
      }
      if (elDevPassBar) {
        elDevPassBar.hidden = !elDevPassBar.hidden;
        if (!elDevPassBar.hidden && elDevPassInput) {
          elDevPassInput.value = '';
          elDevPassInput.classList.remove('is-error');
          elDevPassInput.focus();
        }
      }
    });
  }

  if (elDevPassBar && elDevPassInput) {
    elDevPassInput.addEventListener('input', function () {
      elDevPassInput.classList.remove('is-error');
    });
    elDevPassBar.addEventListener('submit', function (e) {
      e.preventDefault();
      if ((elDevPassInput.value || '') === 'Primo2019$') {
        devOptionsUnlocked = true;
        elDevPassInput.value = '';
        elDevPassInput.classList.remove('is-error');
        elDevPassBar.hidden = true;
        syncDevOptionsUi();
      } else {
        elDevPassInput.classList.add('is-error');
        elDevPassInput.value = '';
        elDevPassInput.focus();
      }
    });
  }
  syncDevOptionsUi();

  var SHORTCUT_DEFS = [
    { id: 'n', keysLabel: 'N', title: 'Neue Aufgaben-Karte', desc: 'Neue Karte in der Schmiede anlegen.', keys: ['n'] },
    { id: 'd', keysLabel: 'D', title: 'Neues Projekt-Deck', desc: 'Neues Projekt-Deck anlegen.', keys: ['d'] },
    { id: 'e', keysLabel: 'E', title: 'Bearbeitungsmodus', desc: 'Bearbeitungsmodus umschalten.', keys: ['e'] },
    { id: 'f', keysLabel: 'F / /', title: 'Kartensuche fokussieren', desc: 'Direkt in die Kartensuche springen.', keys: ['f'] },
    { id: 'h', keysLabel: 'H', title: 'Tab „Heute“ (Tagesfokus)', desc: 'Heute fällige & überfällige Karten.', keys: ['h'] },
    { id: 'a', keysLabel: 'A', title: 'Tab „Aktives Deck“', desc: 'Offene Karten im aktiven Deck.', keys: ['a'] },
    { id: 'b', keysLabel: 'B', title: 'Tab „Binder (Erledigt)“', desc: 'Erledigte Karten im Binder öffnen.', keys: ['b'] },
    { id: '0', keysLabel: '0', title: 'Alle Decks', desc: 'Alle Decks öffnen oder schließen.', keys: ['0'] },
    { id: '1-9', keysLabel: '1 – 9', title: 'Projekt-Decks 1–9', desc: 'Projekt-Deck 1–9 direkt auswählen.', keys: ['1', '9'], sep: '–' },
    { id: 'undo', keysLabel: 'Strg + Z', title: 'Rückgängig', desc: 'Letzten Schritt zurücknehmen.', keys: ['strg-l', 'z'], sep: '+' },
    { id: 'redo', keysLabel: 'Shift + Strg + Z', title: 'Wiederholen', desc: 'Schritt wiederherstellen.', keys: ['shift-l', 'strg-l', 'z'], sep: '+' },
    { id: 'esc', keysLabel: 'Esc', title: 'Schließen / Beenden', desc: 'Menü, Modal oder Modus schließen.', keys: ['esc'] }
  ];

  var KEYBOARD_ROWS = {
    row1: [
      { id: 'deg', file: 'deg.svg', w: 117.91 },
      { id: '1', file: 'hl/1.svg', w: 117.91, group: '1-9' },
      { id: '2', file: 'hl/2.svg', w: 117.91, group: '1-9' },
      { id: '3', file: 'hl/3.svg', w: 117.91, group: '1-9' },
      { id: '4', file: 'hl/4.svg', w: 117.91, group: '1-9' },
      { id: '5', file: 'hl/5.svg', w: 117.91, group: '1-9' },
      { id: '6', file: 'hl/6.svg', w: 117.91, group: '1-9' },
      { id: '7', file: 'hl/7.svg', w: 117.91, group: '1-9' },
      { id: '8', file: 'hl/8.svg', w: 117.91, group: '1-9' },
      { id: '9', file: 'hl/9.svg', w: 117.91, group: '1-9' },
      { id: '0', file: 'hl/0.svg', w: 117.91, group: '0' },
      { id: 'sz', file: 'sz.svg', w: 117.91 },
      { id: 'acute', file: 'acute.svg', w: 117.91 },
      { id: 'delete', file: 'delete.svg', w: 225.95 }
    ],
    row2: [
      { id: 'tab', file: 'tab.svg', w: 170.8 },
      { id: 'q', file: 'q.svg', w: 117.91 },
      { id: 'w', file: 'w.svg', w: 117.91 },
      { id: 'e', file: 'hl/e.svg', w: 117.91, group: 'e' },
      { id: 'r', file: 'r.svg', w: 117.91 },
      { id: 't', file: 't.svg', w: 117.91 },
      { id: 'z', file: 'hl/z.svg', w: 117.91, groups: ['undo', 'redo'], title: 'Strg+Z (Rückgängig) / Shift+Strg+Z (Wiederholen)' },
      { id: 'u', file: 'u.svg', w: 117.91 },
      { id: 'i', file: 'i.svg', w: 117.91 },
      { id: 'o', file: 'o.svg', w: 117.91 },
      { id: 'p', file: 'p.svg', w: 117.91 },
      { id: 'ue', file: 'ue.svg', w: 117.91 },
      { id: 'plus', file: 'plus.svg', w: 117.91 },
      { id: 'enter-top-sp', w: 170.8, spacer: true }
    ],
    row3: [
      { id: 'caps', file: 'caps.svg', w: 222.79 },
      { id: 'a', file: 'hl/a.svg', w: 117.91, group: 'a' },
      { id: 's', file: 's.svg', w: 117.91 },
      { id: 'd', file: 'hl/d.svg', w: 117.91, group: 'd' },
      { id: 'f', file: 'hl/f.svg', w: 117.91, group: 'f' },
      { id: 'g', file: 'g.svg', w: 117.91 },
      { id: 'h', file: 'hl/h.svg', w: 117.91, group: 'h' },
      { id: 'j', file: 'j.svg', w: 117.91 },
      { id: 'k', file: 'k.svg', w: 117.91 },
      { id: 'l', file: 'l.svg', w: 117.91 },
      { id: 'oe', file: 'oe.svg', w: 117.91 },
      { id: 'ae', file: 'ae.svg', w: 117.91 },
      { id: 'hash', file: 'hash.svg', w: 117.91 },
      { id: 'enter-bot-sp', w: 117.91, spacer: true }
    ],
    row4: [
      { id: 'shift-l', file: 'hl/shift-l.svg', w: 256.63, groups: ['redo'], title: 'Shift+Strg+Z · Wiederholen' },
      { id: 'ltgt', file: 'ltgt.svg', w: 117.91 },
      { id: 'y', file: 'y.svg', w: 117.91 },
      { id: 'x', file: 'x.svg', w: 117.91 },
      { id: 'c', file: 'c.svg', w: 117.91 },
      { id: 'v', file: 'v.svg', w: 117.91 },
      { id: 'b', file: 'hl/b.svg', w: 117.91, group: 'b' },
      { id: 'n', file: 'hl/n.svg', w: 117.91, group: 'n' },
      { id: 'm', file: 'm.svg', w: 117.91 },
      { id: 'semi', file: 'semi.svg', w: 117.91 },
      { id: 'colon', file: 'colon.svg', w: 117.91 },
      { id: 'minus', file: 'minus.svg', w: 117.91 },
      { id: 'shift-r', file: 'shift-r.svg', w: 202.09 }
    ],
    row5: [
      { id: 'strg-l', file: 'hl/strg-l.svg', w: 222.79, groups: ['undo', 'redo'], title: 'Strg+Z (Rückgängig) / Shift+Strg+Z (Wiederholen)' },
      { id: 'win', file: 'win.svg', w: 117.91 },
      { id: 'alt', file: 'alt.svg', w: 117.91 },
      { id: 'space', file: 'space.svg', w: 932.8 },
      { id: 'altgr', file: 'altgr.svg', w: 202.09 },
      { id: 'menu', file: 'menu.svg', w: 117.91 },
      { id: 'strg-r', file: 'strg-r.svg', w: 170.8 }
    ]
  };

  var shortcutsRendered = false;

  function setShortcutHoverGroups(groupIds, singleKeyEl) {
    if (!elShortcutsModal) return;
    elShortcutsModal.classList.remove('has-shortcut-hover');
    elShortcutsModal.querySelectorAll('.is-linked-hover').forEach(function (node) {
      node.classList.remove('is-linked-hover');
    });
    if (!groupIds || !groupIds.length) return;
    elShortcutsModal.classList.add('has-shortcut-hover');
    if (singleKeyEl) {
      singleKeyEl.classList.add('is-linked-hover');
      groupIds.forEach(function (gid) {
        var legendMatch = elShortcutsModal.querySelector('.shortcuts-legend-item[data-shortcut-group="' + gid + '"]');
        if (legendMatch) legendMatch.classList.add('is-linked-hover');
      });
      return;
    }
    groupIds.forEach(function (gid) {
      var legendMatch = elShortcutsModal.querySelector('.shortcuts-legend-item[data-shortcut-group="' + gid + '"]');
      if (legendMatch) legendMatch.classList.add('is-linked-hover');
      elShortcutsModal.querySelectorAll('.kb-key[data-shortcut-groups]').forEach(function (keyNode) {
        var list = (keyNode.getAttribute('data-shortcut-groups') || '').split(/\s+/);
        if (list.indexOf(gid) !== -1) keyNode.classList.add('is-linked-hover');
      });
    });
  }

  function renderShortcutsKeyHtml(k, dropDelayMs) {
    if (k.spacer) {
      return '<span class="kb-key kb-key-spacer" style="--u:' + k.w + '" aria-hidden="true"></span>';
    }
    var grpList = Array.isArray(k.groups) ? k.groups : (k.group ? [k.group] : []);
    var cls = 'kb-key' + (grpList.length ? ' is-shortcut' : '');
    var attr = grpList.length ? ' data-shortcut-groups="' + escapeHtml(grpList.join(' ')) + '"' : '';
    var titleText = k.title || '';
    if (!titleText && grpList.length === 1) {
      if (grpList[0] === '1-9') {
        titleText = 'Projekt-Deck ' + k.id;
      } else {
        var def = SHORTCUT_DEFS.find(function (d) { return d.id === grpList[0]; });
        if (def) titleText = def.title;
      }
    }
    var titleAttr = titleText ? ' title="' + escapeHtml(titleText) + '"' : '';
    var delayStyle = typeof dropDelayMs === 'number' ? ';--kb-drop-delay:' + dropDelayMs + 'ms' : '';
    var imgPath = grpList.length ? 'assets/keyboard/' + k.file : 'assets/keyboard/gray/' + k.file;
    return (
      '<span class="' + cls + '" style="--u:' + k.w + delayStyle + '"' + attr + titleAttr + '>' +
        '<img src="' + imgPath + '" alt="" draggable="false" />' +
      '</span>'
    );
  }

  function renderShortcutsModal() {
    if (shortcutsRendered) return;
    if (elShortcutsKeyboardStage) {
      var r1 = '<div class="kb-row">' + KEYBOARD_ROWS.row1.map(function (k, idx) {
        return renderShortcutsKeyHtml(k, idx * 24);
      }).join('') + '</div>';
      var r2 = '<div class="kb-row">' + KEYBOARD_ROWS.row2.map(function (k, idx) {
        return renderShortcutsKeyHtml(k, 65 + idx * 24);
      }).join('') + '</div>';
      var r3 = '<div class="kb-row">' + KEYBOARD_ROWS.row3.map(function (k, idx) {
        return renderShortcutsKeyHtml(k, 130 + idx * 24);
      }).join('') + '</div>';
      var enterHtml = '<span class="kb-key kb-key-enter" style="--kb-drop-delay:' + (65 + 13 * 24) + 'ms"><img src="assets/keyboard/gray/enter.svg" alt="Enter" draggable="false" /></span>';
      var r23 = '<div class="kb-rows-23">' + r2 + r3 + enterHtml + '</div>';
      var r4 = '<div class="kb-row">' + KEYBOARD_ROWS.row4.map(function (k, idx) {
        return renderShortcutsKeyHtml(k, 195 + idx * 24);
      }).join('') + '</div>';
      var r5 = '<div class="kb-row">' + KEYBOARD_ROWS.row5.map(function (k, idx) {
        return renderShortcutsKeyHtml(k, 260 + idx * 42);
      }).join('') + '</div>';
      elShortcutsKeyboardStage.innerHTML = '<div class="kb-board">' + r1 + r23 + r4 + r5 + '</div>';
    }
    if (elShortcutsLegend) {
      elShortcutsLegend.innerHTML = SHORTCUT_DEFS.map(function (def, defIdx) {
        var iconsHtml = def.keys.map(function (k, idx) {
          var sepHtml = (idx > 0 && def.sep) ? '<span class="shortcuts-legend-sep">' + escapeHtml(def.sep) + '</span>' : '';
          return sepHtml +
            '<span class="shortcuts-legend-key-wrap">' +
              '<img class="shortcuts-legend-key-img is-normal" src="assets/keyboard/' + k + '.svg" alt="" draggable="false" />' +
              '<img class="shortcuts-legend-key-img is-hl" src="assets/keyboard/hl/' + k + '.svg" alt="" draggable="false" />' +
            '</span>';
        }).join('');
        return (
          '<div class="shortcuts-legend-item" data-shortcut-group="' + escapeHtml(def.id) + '" style="--leg-delay:' + (860 + defIdx * 40) + 'ms">' +
            '<span class="shortcuts-legend-keys">' + iconsHtml + '</span>' +
            '<span class="shortcuts-legend-copy">' +
              '<span class="shortcuts-legend-title">' + escapeHtml(def.title) + '</span>' +
              '<span class="shortcuts-legend-desc">' + escapeHtml(def.desc) + '</span>' +
            '</span>' +
          '</div>'
        );
      }).join('');
    }
    if (elShortcutsModal) {
      elShortcutsModal.querySelectorAll('.kb-key[data-shortcut-groups]').forEach(function (node) {
        var grps = (node.getAttribute('data-shortcut-groups') || '').split(/\s+/).filter(Boolean);
        node.addEventListener('mouseenter', function () { setShortcutHoverGroups(grps, node); });
        node.addEventListener('mouseleave', function () { setShortcutHoverGroups(null); });
      });
      elShortcutsModal.querySelectorAll('.shortcuts-legend-item[data-shortcut-group]').forEach(function (node) {
        var grp = node.getAttribute('data-shortcut-group');
        node.addEventListener('mouseenter', function () { setShortcutHoverGroups(grp ? [grp] : null, null); });
        node.addEventListener('mouseleave', function () { setShortcutHoverGroups(null); });
      });
    }
    shortcutsRendered = true;
  }

  var shortcutsDropTimer = null;

  function openShortcutsModal() {
    if (!elShortcutsModal) return;
    if (elDevMenuPopover && !elDevMenuPopover.hidden) setDevMenuOpen(false);
    renderShortcutsModal();
    setShortcutHoverGroups(null);
    elShortcutsModal.hidden = false;
    if (elShortcutsInfoBtn) elShortcutsInfoBtn.classList.add('is-active');

    var boardEl = elShortcutsKeyboardStage && elShortcutsKeyboardStage.querySelector('.kb-board');
    if (shortcutsDropTimer) {
      clearTimeout(shortcutsDropTimer);
      shortcutsDropTimer = null;
    }
    if (boardEl) boardEl.classList.remove('is-dropping');
    if (elShortcutsLegend) elShortcutsLegend.classList.remove('is-dropping');
    if (boardEl) void boardEl.offsetWidth;
    if (boardEl) boardEl.classList.add('is-dropping');
    if (elShortcutsLegend) elShortcutsLegend.classList.add('is-dropping');
    shortcutsDropTimer = setTimeout(function () {
      if (boardEl) boardEl.classList.remove('is-dropping');
      if (elShortcutsLegend) elShortcutsLegend.classList.remove('is-dropping');
      shortcutsDropTimer = null;
    }, 1660);
  }

  function closeShortcutsModal() {
    if (!elShortcutsModal) return;
    if (shortcutsDropTimer) {
      clearTimeout(shortcutsDropTimer);
      shortcutsDropTimer = null;
    }
    var boardEl = elShortcutsKeyboardStage && elShortcutsKeyboardStage.querySelector('.kb-board');
    if (boardEl) boardEl.classList.remove('is-dropping');
    if (elShortcutsLegend) elShortcutsLegend.classList.remove('is-dropping');
    elShortcutsModal.hidden = true;
    setShortcutHoverGroups(null);
    if (elShortcutsInfoBtn) elShortcutsInfoBtn.classList.remove('is-active');
  }

  if (elShortcutsInfoBtn) {
    elShortcutsInfoBtn.addEventListener('click', function () {
      if (elShortcutsModal && !elShortcutsModal.hidden) {
        closeShortcutsModal();
      } else {
        openShortcutsModal();
      }
    });
  }
  if (elShortcutsBackdrop) elShortcutsBackdrop.addEventListener('click', closeShortcutsModal);
  if (elShortcutsClose) elShortcutsClose.addEventListener('click', closeShortcutsModal);

  // =========================================================
  // Interaktives Bürohund-Tutorial
  // =========================================================
  var TUTORIAL_STEPS = [
    {
      title: 'Willkommen bei CueCards!',
      text: 'Wuff! Ich bin dein Bürohund und zeige dir in wenigen Schritten, wie du deine Aufgaben als Sammelkarten meisterst, XP sammelst und den Überblick behältst.',
      mobileText: 'Wuff! Ich zeige dir kurz, wie du Aufgaben als Karten meisterst und XP sammelst.',
      dog: 'assets/tutorial/hund-1.png',
      side: 'left',
      target: null
    },
    {
      title: 'Projekt-Decks & Sticker',
      text: 'Oben sortierst du deine Aufgaben in Projekt-Decks. Klicke ein Deck an, um nur dessen Karten zu sehen – und klebe bei Bedarf Status-Sticker direkt auf deine Decks.',
      mobileText: 'Oben sortierst du deine Decks. Tippe ein Deck an oder öffne rechts die Sticker-Schublade.',
      dog: 'assets/tutorial/hund-2.png',
      side: 'right',
      target: '#project-deck-bar'
    },
    {
      title: 'Ansichten, Suche & Tagesfokus',
      text: 'Wechsle zwischen offenem Deck, dem „Heute“-Fokus für fällige Aufgaben samt Tages-Wasser oder dem Binder. Rechts kannst du gezielt sortieren und suchen.',
      mobileText: 'Wechsle zwischen Deck, „Heute“ mit Tages-Wasser und Binder oder durchsuche deine Karten.',
      dog: 'assets/tutorial/hund-3.png',
      side: 'right',
      target: '.toolbar-inner'
    },
    {
      title: 'Deine Aufgaben-Karten',
      text: 'Klicke eine Karte an, um Details zu öffnen, oder ziehe sie per Drag-and-Drop an eine andere Stelle oder in ein Deck. Jede erledigte Aufgabe bringt Trainer-XP!',
      mobileText: 'Tippe eine Karte an für Details oder halte sie gedrückt, um sie frei zu verschieben.',
      dog: 'assets/tutorial/hund-1.png',
      side: 'left',
      target: '#card-grid'
    },
    {
      title: 'Ablagestapel & Binder',
      text: 'Ziehe fertige Karten hierher auf den Ablagestapel und übernimm sie mit einem Klick endgültig in den Binder. Im Binder kannst du Karten ebenso wiederherstellen.',
      mobileText: 'Halte eine Karte gedrückt: Unten erscheint der Ablagestapel zum Erledigen für den Binder.',
      dog: 'assets/tutorial/hund-2.png',
      side: 'right',
      target: '.discard-rail',
      mobileTarget: '.discard-pile-dock'
    },
    {
      title: 'Schnell-Leiste & Filter',
      text: 'Unten machst du Schritte rückgängig (Strg+Z), legst über + neue Karten oder Decks an, schaltest den Bearbeitungsmodus um und filterst nach Kategorie oder Aufwand (1–6).',
      mobileText: 'Unten machst du Schritte rückgängig, legst über + Neues an oder filterst nach Typ & Aufwand.',
      dog: 'assets/tutorial/hund-3.png',
      side: 'right',
      target: '.skb-bottom-dock'
    },
    {
      title: 'Deck-Archiv',
      text: 'Über diese Lederlasche öffnest du dein Deck-Archiv als Ordner nach Monaten. Ziehe Decks zum Archivieren auf die Lasche oder ziehe sie zum Wiederherstellen wieder hoch.',
      mobileText: 'Über die Archiv-Lasche öffnest du abgelegte Decks oder ziehst ein aktives Deck direkt hinein.',
      dog: 'assets/tutorial/hund-1.png',
      side: 'left',
      target: '#btn-archive-strap'
    },
    {
      title: 'Kürzel, Import & Backup',
      text: 'Oben rechts findest du das „i“ für alle Tastenkürzel, dieses „?“ Tutorial sowie das Zahnrad für Excel-/CSV-/Trello-Importe, Kartenfarben und komplette Backups. Viel Erfolg!',
      mobileText: 'Oben rechts findest du Kürzel, dieses „?“ Tutorial sowie Importe, Design & Backups.',
      dog: 'assets/tutorial/hund-2.png',
      side: 'right',
      target: '.header-stats'
    }
  ];

  var tutorialStepIndex = 0;
  var tutorialAnimTimer = null;
  var tutorialHintTimer = null;
  var tutorialSpotlightTimers = [];

  function clearTutorialSpotlightTimers() {
    while (tutorialSpotlightTimers.length) {
      clearTimeout(tutorialSpotlightTimers.pop());
    }
  }

  function scheduleTutorialSpotlight(delayMs) {
    var tid = setTimeout(function () {
      positionTutorialSpotlight();
    }, delayMs);
    tutorialSpotlightTimers.push(tid);
  }

  function isMobileTutorialViewport() {
    return !!(window.matchMedia && window.matchMedia('(max-width: 780px)').matches);
  }

  function getTutorialStepTarget(step) {
    if (!step) return null;
    if (isMobileTutorialViewport() && Object.prototype.hasOwnProperty.call(step, 'mobileTarget')) {
      return step.mobileTarget;
    }
    return step.target;
  }

  function positionTutorialSpotlight() {
    if (!elTutorialOverlay || elTutorialOverlay.hidden || !elTutorialSpotlight) return;
    var step = TUTORIAL_STEPS[tutorialStepIndex];
    var mobileView = isMobileTutorialViewport();
    var stepTarget = getTutorialStepTarget(step);
    var isMobileBottomTarget = mobileView && (stepTarget === '.skb-bottom-dock' || stepTarget === '.discard-pile-dock');
    var targetEl = stepTarget ? document.querySelector(stepTarget) : null;
    if (!targetEl) {
      elTutorialSpotlight.hidden = true;
      elTutorialOverlay.classList.remove('has-spotlight', 'has-bottom-target', 'has-mobile-bottom-target');
      return;
    }
    var rawRect = targetEl.getBoundingClientRect();
    var rect = {
      top: rawRect.top,
      left: rawRect.left,
      width: rawRect.width,
      height: rawRect.height
    };
    if (stepTarget === '#btn-archive-strap' && targetEl.parentElement) {
      var clipRect = targetEl.parentElement.getBoundingClientRect();
      var visRight = Math.min(rawRect.right, clipRect.right);
      var visLeft = Math.max(rawRect.left, clipRect.left);
      rect.left = visLeft;
      rect.width = Math.max(0, visRight - visLeft);
    }
    if (stepTarget === '.discard-pile-dock' && rect.top < window.innerHeight) {
      rect.height = Math.max(0, Math.min(rect.height, window.innerHeight - 2 - rect.top));
    }
    if (rect.width <= 0 || rect.height <= 0) {
      elTutorialSpotlight.hidden = true;
      elTutorialOverlay.classList.remove('has-spotlight', 'has-bottom-target', 'has-mobile-bottom-target');
      return;
    }
    var pad = (stepTarget === '#project-deck-bar') ? 0 : 4;
    elTutorialOverlay.classList.add('has-spotlight');
    elTutorialOverlay.classList.toggle('has-bottom-target', stepTarget === '.skb-bottom-dock');
    elTutorialOverlay.classList.toggle('has-mobile-bottom-target', isMobileBottomTarget);

    if (mobileView && !isMobileBottomTarget && elTutorialStage) {
      var stageRect = elTutorialStage.getBoundingClientRect();
      if (rect.top < stageRect.top - 24 && rect.top + rect.height > stageRect.top - 14) {
        rect.height = Math.max(40, (stageRect.top - 14) - rect.top);
      }
    }

    elTutorialSpotlight.hidden = false;
    elTutorialSpotlight.style.top = Math.round(rect.top - pad) + 'px';
    elTutorialSpotlight.style.left = Math.round(rect.left - pad) + 'px';
    elTutorialSpotlight.style.width = Math.round(rect.width + pad * 2) + 'px';
    elTutorialSpotlight.style.height = Math.round(rect.height + pad * 2) + 'px';
  }

  function renderTutorialStep(idx) {
    if (!elTutorialOverlay) return;
    var total = TUTORIAL_STEPS.length;
    tutorialStepIndex = Math.max(0, Math.min(total - 1, idx));
    var step = TUTORIAL_STEPS[tutorialStepIndex];
    var mobileView = isMobileTutorialViewport();
    var stepTarget = getTutorialStepTarget(step);
    var isMobileBottomTarget = mobileView && (stepTarget === '.skb-bottom-dock' || stepTarget === '.discard-pile-dock');

    clearTutorialSpotlightTimers();
    document.body.classList.toggle('is-tutorial-discard-preview', mobileView && stepTarget === '.discard-pile-dock');
    elTutorialOverlay.classList.toggle('has-mobile-bottom-target', isMobileBottomTarget);

    if (elTutorialDogImg) {
      elTutorialDogImg.src = step.dog;
    }
    if (elTutorialStage) {
      elTutorialStage.classList.toggle('is-side-left', step.side !== 'right');
      elTutorialStage.classList.toggle('is-side-right', step.side === 'right');
      elTutorialStage.classList.remove('is-animating');
      void elTutorialStage.offsetWidth;
      elTutorialStage.classList.add('is-animating');
      clearTimeout(tutorialAnimTimer);
      tutorialAnimTimer = setTimeout(function () {
        if (elTutorialStage) elTutorialStage.classList.remove('is-animating');
      }, 420);
    }

    if (elTutorialTapHint) {
      elTutorialTapHint.classList.remove('is-visible');
      clearTimeout(tutorialHintTimer);
      tutorialHintTimer = setTimeout(function () {
        if (elTutorialTapHint && elTutorialOverlay && !elTutorialOverlay.hidden) {
          elTutorialTapHint.classList.add('is-visible');
        }
      }, 520);
    }

    if (elTutorialStepBadge) {
      elTutorialStepBadge.textContent = (tutorialStepIndex + 1) + ' / ' + total;
    }
    if (elTutorialTitle) {
      elTutorialTitle.textContent = step.title;
    }
    if (elTutorialText) {
      elTutorialText.textContent = mobileView ? (step.mobileText || step.text) : step.text;
    }
    if (elTutorialPrevBtn) {
      elTutorialPrevBtn.disabled = tutorialStepIndex === 0;
    }
    if (elTutorialNextBtn) {
      var isLastStep = tutorialStepIndex === total - 1;
      elTutorialNextBtn.title = isLastStep ? 'Klicken zum Beenden' : 'Klicken zum Fortfahren';
      elTutorialNextBtn.setAttribute('aria-label', isLastStep ? 'Tutorial beenden' : 'Nächster Schritt');
      elTutorialNextBtn.textContent = isLastStep ? 'Klicken zum Beenden' : 'Klicken zum Fortfahren';
    }
    if (elTutorialDots) {
      elTutorialDots.innerHTML = TUTORIAL_STEPS.map(function (_s, i) {
        return '<button type="button" class="tutorial-dot' + (i === tutorialStepIndex ? ' is-active' : '') + '" data-tutorial-step="' + i + '" aria-label="Schritt ' + (i + 1) + '"></button>';
      }).join('');
    }

    var targetEl = stepTarget ? document.querySelector(stepTarget) : null;
    if (stepTarget === '#btn-archive-strap' && targetEl && targetEl.parentElement) {
      targetEl.parentElement.scrollLeft = 0;
    }
    var scrollEl = (stepTarget === '#btn-archive-strap')
      ? (document.querySelector('.deck-bar-stage') || targetEl)
      : targetEl;
    if (mobileView) {
      if (stepTarget === '.header-stats' || stepTarget === '#project-deck-bar') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (scrollEl && !isMobileBottomTarget) {
        var mr = scrollEl.getBoundingClientRect();
        var desiredTop = stepTarget === '#btn-archive-strap' ? 96 : 68;
        var targetScrollY = Math.max(0, Math.round(window.scrollY + mr.top - desiredTop));
        window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
      }
      scheduleTutorialSpotlight(160);
      scheduleTutorialSpotlight(360);
      scheduleTutorialSpotlight(560);
    } else if (scrollEl && stepTarget !== '.skb-bottom-dock') {
      var r = scrollEl.getBoundingClientRect();
      if (r.top < 16 || r.bottom > window.innerHeight - 16) {
        scrollEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        scheduleTutorialSpotlight(240);
      }
    }
    positionTutorialSpotlight();
  }

  function openTutorial() {
    if (!elTutorialOverlay) return;
    if (elShortcutsModal && !elShortcutsModal.hidden) closeShortcutsModal();
    if (elDevMenuPopover && !elDevMenuPopover.hidden) setDevMenuOpen(false);
    if (state.filterStatus === 'archive') {
      state.filterStatus = 'open';
      if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-archive-closing', 'is-archive-entering', 'has-archive-preview');
      syncTabButtons();
      renderGrid();
    }
    elTutorialOverlay.hidden = false;
    if (elTutorialOpenBtn) elTutorialOpenBtn.classList.add('is-active');
    renderTutorialStep(0);
    window.addEventListener('resize', positionTutorialSpotlight);
    window.addEventListener('scroll', positionTutorialSpotlight, true);
  }

  function closeTutorial() {
    if (!elTutorialOverlay || elTutorialOverlay.hidden) return;
    clearTimeout(tutorialAnimTimer);
    clearTimeout(tutorialHintTimer);
    clearTutorialSpotlightTimers();
    document.body.classList.remove('is-tutorial-discard-preview');
    elTutorialOverlay.hidden = true;
    elTutorialOverlay.classList.remove('has-spotlight', 'has-bottom-target', 'has-mobile-bottom-target');
    if (elTutorialSpotlight) elTutorialSpotlight.hidden = true;
    if (elTutorialStage) elTutorialStage.classList.remove('is-animating');
    if (elTutorialTapHint) elTutorialTapHint.classList.remove('is-visible');
    if (elTutorialOpenBtn) elTutorialOpenBtn.classList.remove('is-active');
    window.removeEventListener('resize', positionTutorialSpotlight);
    window.removeEventListener('scroll', positionTutorialSpotlight, true);
  }

  if (elTutorialOpenBtn) {
    elTutorialOpenBtn.addEventListener('click', function () {
      if (elTutorialOverlay && !elTutorialOverlay.hidden) {
        closeTutorial();
      } else {
        openTutorial();
      }
    });
  }
  if (elTutorialCloseBtn) {
    elTutorialCloseBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      closeTutorial();
    });
  }
  if (elTutorialOverlay) {
    elTutorialOverlay.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && (ev.target.closest('#btn-tutorial-close') || ev.target.closest('.tutorial-dot'))) {
        return;
      }
      if (tutorialStepIndex < TUTORIAL_STEPS.length - 1) {
        renderTutorialStep(tutorialStepIndex + 1);
      } else {
        closeTutorial();
      }
    });
  }
  if (elTutorialPrevBtn) {
    elTutorialPrevBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (tutorialStepIndex > 0) renderTutorialStep(tutorialStepIndex - 1);
    });
  }
  if (elTutorialNextBtn) {
    elTutorialNextBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (tutorialStepIndex < TUTORIAL_STEPS.length - 1) {
        renderTutorialStep(tutorialStepIndex + 1);
      } else {
        closeTutorial();
      }
    });
  }
  if (elTutorialDots) {
    elTutorialDots.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var dot = ev.target.closest('.tutorial-dot[data-tutorial-step]');
      if (!dot) return;
      var sIdx = parseInt(dot.getAttribute('data-tutorial-step'), 10);
      if (!isNaN(sIdx)) renderTutorialStep(sIdx);
    });
  }

  // =========================================================
  // Excel- / CSV-Import mit Vorschau-Dialog
  // =========================================================
  var excelImportState = {
    fileName: '',
    sheetName: '',
    items: []
  };

  function updateExcelImportSummary() {
    var total = excelImportState.items.length;
    var selected = excelImportState.items.filter(function (it) { return it.selected; }).length;
    if (elExcelImportSummary) {
      elExcelImportSummary.textContent = selected + ' von ' + total + ' Karten ausgewählt';
    }
    if (elExcelImportConfirm) {
      elExcelImportConfirm.disabled = selected === 0;
    }
  }

  function populateExcelDeckSelect() {
    if (!elExcelImportDeck) return;
    var hasDeckCol = excelImportState.items.some(function (it) { return !!(it.deckName && it.deckName.trim()); });
    var html = '';
    if (hasDeckCol) {
      html += '<option value="__per_row__">Decks aus Tabelle übernehmen</option>';
    }
    html += '<option value="__new__">+ Neues Deck aus Dateinamen</option>';
    html += '<option value="">Kein Deck (Ohne Deck)</option>';
    getActiveDecks().forEach(function (d) {
      html += '<option value="' + escapeHtml(d.id) + '">' + escapeHtml(d.name) + '</option>';
    });
    elExcelImportDeck.innerHTML = html;

    if (hasDeckCol) {
      elExcelImportDeck.value = '__per_row__';
    } else if (state.activeDeckId && state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned' && getActiveDeckById(state.activeDeckId)) {
      elExcelImportDeck.value = state.activeDeckId;
    } else {
      elExcelImportDeck.value = '__new__';
    }
  }

  function renderExcelImportTable() {
    if (!elExcelImportList) return;
    if (!excelImportState.items.length) {
      elExcelImportList.innerHTML = '<div class="excel-import-empty">Keine importierbaren Aufgabenzeilen in dieser Datei gefunden.</div>';
      updateExcelImportSummary();
      return;
    }
    var allChecked = excelImportState.items.every(function (it) { return it.selected; });
    var rowsHtml = excelImportState.items.map(function (it, idx) {
      var statusCls = it.status === 'done' ? 'is-done' : (it.inProgress ? 'is-working' : 'is-open');
      var statusLabel = it.status === 'done' ? 'Binder' : (it.inProgress ? 'In Arbeit' : 'Offen');
      var dateStr = it.date ? it.date.display : '—';
      var metaParts = [];
      if (it.deckName) metaParts.push('<span class="excel-row-deck" title="Deck / Liste: ' + escapeHtml(it.deckName) + '">📋 ' + escapeHtml(it.deckName) + '</span>');
      if (it.folderPath) metaParts.push('<span class="excel-row-path" title="' + escapeHtml(it.folderPath) + '">📁 ' + escapeHtml(it.folderPath) + '</span>');
      var subtasksHtml = '';
      if (it.moves && it.moves.length) {
        subtasksHtml = '<div class="excel-row-subtasks">' + it.moves.map(function (mv) {
          return '<span class="excel-row-subtask-chip" title="' + escapeHtml((mv.title || '') + (mv.desc ? ' — ' + mv.desc : '')) + '">• ' + escapeHtml(mv.title || '') + '</span>';
        }).join('') + '</div>';
      }
      return (
        '<tr class="excel-import-row' + (it.selected ? '' : ' is-unchecked') + '" data-row-idx="' + idx + '">' +
          '<td><input type="checkbox" class="excel-row-check"' + (it.selected ? ' checked' : '') + ' aria-label="' + escapeHtml(it.title) + ' auswählen" /></td>' +
          '<td>' +
            '<div class="excel-row-title" title="' + escapeHtml(it.rawTitle || it.title) + '">' + escapeHtml(it.title) + '</div>' +
            subtasksHtml +
            (metaParts.length ? '<div class="excel-row-meta">' + metaParts.join('') + '</div>' : '') +
          '</td>' +
          '<td>' +
            '<select class="excel-row-select excel-row-cat" aria-label="Kategorie">' +
              '<option value="grafik"' + (it.element === 'grafik' ? ' selected' : '') + '>✦ Grafik</option>' +
              '<option value="web"' + (it.element === 'web' ? ' selected' : '') + '>⚡ Web</option>' +
              '<option value="print"' + (it.element === 'print' ? ' selected' : '') + '>🌿 Print</option>' +
              '<option value="orga"' + (it.element === 'orga' ? ' selected' : '') + '>💧 Orga</option>' +
            '</select>' +
          '</td>' +
          '<td>' +
            '<select class="excel-row-select excel-row-effort" aria-label="Aufwand">' +
              [1, 2, 3, 4, 5, 6].map(function (lvl) {
                return '<option value="' + lvl + '"' + (it.rarity === lvl ? ' selected' : '') + '>' + lvl + '</option>';
              }).join('') +
            '</select>' +
          '</td>' +
          '<td>' + escapeHtml(dateStr) + '</td>' +
          '<td><span class="excel-status-pill ' + statusCls + '">' + statusLabel + '</span></td>' +
        '</tr>'
      );
    }).join('');

    elExcelImportList.innerHTML =
      '<table class="excel-import-table">' +
        '<thead><tr>' +
          '<th><input type="checkbox" id="excel-import-select-all"' + (allChecked ? ' checked' : '') + ' title="Alle an-/abwählen" /></th>' +
          '<th>Aufgabe</th>' +
          '<th>Kategorie</th>' +
          '<th>Aufwand</th>' +
          '<th>Datum</th>' +
          '<th>Status</th>' +
        '</tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
      '</table>';

    var elSelectAll = document.getElementById('excel-import-select-all');
    if (elSelectAll) {
      elSelectAll.addEventListener('change', function () {
        var checked = elSelectAll.checked;
        excelImportState.items.forEach(function (it) { it.selected = checked; });
        elExcelImportList.querySelectorAll('.excel-import-row').forEach(function (tr) {
          tr.classList.toggle('is-unchecked', !checked);
          var cb = tr.querySelector('.excel-row-check');
          if (cb) cb.checked = checked;
        });
        updateExcelImportSummary();
      });
    }

    elExcelImportList.querySelectorAll('.excel-import-row').forEach(function (tr) {
      var idx = parseInt(tr.getAttribute('data-row-idx'), 10);
      var item = excelImportState.items[idx];
      if (!item) return;

      var cb = tr.querySelector('.excel-row-check');
      var catSel = tr.querySelector('.excel-row-cat');
      var effSel = tr.querySelector('.excel-row-effort');

      if (cb) {
        cb.addEventListener('change', function () {
          item.selected = cb.checked;
          tr.classList.toggle('is-unchecked', !cb.checked);
          if (elSelectAll) {
            elSelectAll.checked = excelImportState.items.every(function (it) { return it.selected; });
          }
          updateExcelImportSummary();
        });
      }
      if (catSel) {
        catSel.addEventListener('change', function () { item.element = catSel.value; });
      }
      if (effSel) {
        effSel.addEventListener('change', function () { item.rarity = parseInt(effSel.value, 10) || 1; });
      }
    });

    updateExcelImportSummary();
  }

  function closeExcelImportModal() {
    if (!elExcelImportModal) return;
    elExcelImportModal.hidden = true;
    excelImportState = { fileName: '', sheetName: '', items: [] };
  }

  function applySmartSplitToImportItems(useSmart) {
    excelImportState.items.forEach(function (it) {
      if (useSmart) {
        it.title = it.smartTitle || it.rawTitle || it.title;
        it.moves = Array.isArray(it.smartMoves) ? it.smartMoves.slice() : (it.moves || []);
      } else {
        it.title = it.rawTitle || it.title;
        it.moves = Array.isArray(it.rawMoves) ? it.rawMoves.slice() : [];
      }
    });
  }

  function openExcelImportModal(parsed) {
    if (!elExcelImportModal) return;
    var isTrello = parsed && parsed.sourceType === 'trello';
    if (elExcelImportDateMode) {
      elExcelImportDateMode.value = isTrello ? 'due' : 'created';
    }
    if (elExcelImportSmartSplit) {
      elExcelImportSmartSplit.checked = true;
    }
    if (elExcelImportIncludeDone) {
      elExcelImportIncludeDone.checked = !isTrello;
    }
    var useSmart = elExcelImportSmartSplit ? elExcelImportSmartSplit.checked : true;
    var includeDone = elExcelImportIncludeDone ? elExcelImportIncludeDone.checked : !isTrello;
    excelImportState = {
      fileName: parsed.fileName || 'Import',
      sheetName: parsed.sheetName || '',
      items: (parsed.items || []).map(function (it) {
        return Object.assign({}, it, {
          selected: it.status !== 'done' || includeDone
        });
      })
    };
    applySmartSplitToImportItems(useSmart);
    if (elExcelImportFilename) {
      elExcelImportFilename.textContent = excelImportState.fileName;
    }
    populateExcelDeckSelect();
    renderExcelImportTable();
    elExcelImportModal.hidden = false;
  }

  var IMPORT_DECK_PALETTE = ['#CD1719', '#2563EB', '#059669', '#D97706', '#7C3AED', '#0891B2', '#BE185D', '#334155'];

  function findOrCreateDeckByName(rawName) {
    var clean = String(rawName || '').trim().slice(0, 36);
    if (!clean) return '';
    var lower = clean.toLowerCase();
    var existing = state.decks.find(function (d) { return !d.archived && (d.name || '').trim().toLowerCase() === lower; });
    if (existing) return existing.id;
    var paletteColor = IMPORT_DECK_PALETTE[state.decks.length % IMPORT_DECK_PALETTE.length];
    var created = {
      id: 'deck-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: clean,
      color: paletteColor,
      folderPath: '',
      imageData: null,
      imageFit: 'cover',
      imageZoom: 1,
      imageOffsetX: 0,
      imageOffsetY: 0
    };
    state.decks.push(created);
    return created.id;
  }

  if (elExcelImportBtn && elExcelImportFile) {
    elExcelImportBtn.addEventListener('click', function () {
      setDevMenuOpen(false);
      elExcelImportFile.value = '';
      elExcelImportFile.click();
    });
    elExcelImportFile.addEventListener('change', function () {
      var file = elExcelImportFile.files && elExcelImportFile.files[0];
      if (!file || !window.PokeExcelImport) return;
      window.PokeExcelImport.parseExcelFile(file).then(function (parsed) {
        openExcelImportModal(parsed);
      }).catch(function (err) {
        alert('Excel-Import fehlgeschlagen: ' + (err && err.message ? err.message : String(err)));
      });
    });
  }

  if (elExcelImportSmartSplit) {
    elExcelImportSmartSplit.addEventListener('change', function () {
      applySmartSplitToImportItems(elExcelImportSmartSplit.checked);
      renderExcelImportTable();
    });
  }

  if (elExcelImportIncludeDone) {
    elExcelImportIncludeDone.addEventListener('change', function () {
      var inc = elExcelImportIncludeDone.checked;
      excelImportState.items.forEach(function (it) {
        if (it.status === 'done') it.selected = inc;
      });
      renderExcelImportTable();
    });
  }

  if (elExcelImportBackdrop) elExcelImportBackdrop.addEventListener('click', closeExcelImportModal);
  if (elExcelImportClose) elExcelImportClose.addEventListener('click', closeExcelImportModal);
  if (elExcelImportCancel) elExcelImportCancel.addEventListener('click', closeExcelImportModal);

  if (elExcelImportConfirm) {
    elExcelImportConfirm.addEventListener('click', function () {
      var chosen = excelImportState.items.filter(function (it) { return it.selected; });
      if (!chosen.length) return;

      var targetChoice = elExcelImportDeck ? elExcelImportDeck.value : '';
      var dateMode = elExcelImportDateMode ? elExcelImportDateMode.value : 'created';
      var includeDone = elExcelImportIncludeDone ? elExcelImportIncludeDone.checked : true;
      var resolvedDeckId = targetChoice;
      var decksChanged = false;

      if (targetChoice === '__new__') {
        var deckTitle = excelImportState.fileName.replace(/\.(xlsx|csv|tsv|json)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Import';
        resolvedDeckId = findOrCreateDeckByName(deckTitle);
        decksChanged = true;
      }

      var now = Date.now();
      var openImported = 0;
      var doneImported = 0;

      for (var i = chosen.length - 1; i >= 0; i--) {
        var it = chosen[i];
        var itemDeckId = resolvedDeckId;
        if (targetChoice === '__per_row__') {
          if (it.deckName) {
            var beforeCount = state.decks.length;
            itemDeckId = findOrCreateDeckByName(it.deckName);
            if (state.decks.length !== beforeCount) decksChanged = true;
          } else {
            itemDeckId = (state.activeDeckId && state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned') ? state.activeDeckId : '';
          }
        }

        var card = Engine.createManualTaskCard({
          title: it.title,
          summary: '',
          element: it.element,
          rarity: String(it.rarity || 1),
          moves: Array.isArray(it.moves) ? it.moves.slice(0, MAX_SUBTASKS) : [],
          folderPath: it.folderPath || '',
          deckId: itemDeckId
        });

        if (Array.isArray(it.moves) && Array.isArray(card.moves)) {
          for (var mi = 0; mi < card.moves.length && mi < it.moves.length; mi++) {
            if (it.moves[mi] && it.moves[mi].done) card.moves[mi].done = true;
          }
        }

        card.id = 'task-xls-' + now + '-' + i + '-' + Math.floor(Math.random() * 1000);
        if (dateMode === 'due' && it.date) {
          card.dueDate = it.date.iso;
          card.createdAt = now - (i * 100);
        } else if (dateMode === 'created' && it.date) {
          card.createdAt = it.date.timestamp;
        } else {
          card.createdAt = now - (i * 100);
        }

        if (includeDone && it.status === 'done') {
          card.status = 'done';
          card.completedAt = now;
          doneImported++;
        } else {
          card.status = 'open';
          openImported++;
        }

        state.tasks.unshift(card);
      }

      if (decksChanged) {
        if (resolvedDeckId && targetChoice === '__new__') {
          state.activeDeckId = resolvedDeckId;
        }
        saveDecks();
        populateDeckSelects();
      } else if (resolvedDeckId && resolvedDeckId !== '__per_row__' && resolvedDeckId !== state.activeDeckId) {
        state.activeDeckId = resolvedDeckId;
        saveDecks();
      }

      state.filterStatus = (openImported === 0 && doneImported > 0) ? 'done' : 'open';
      syncTabButtons();
      saveState();
      renderGrid();
      closeExcelImportModal();
    });
  }

  // =========================================================
  // Komplett-Backup Export & Wiederherstellen (.json)
  // =========================================================
  var pendingBackupData = null;

  function formatBackupTimestamp(isoStr) {
    if (!isoStr) return '';
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

  function syncLastBackupMetaUi() {
    if (!elBackupLastMeta) return;
    var iso = '';
    try {
      iso = localStorage.getItem(BACKUP_META_KEY) || '';
    } catch (e) {}
    var formatted = formatBackupTimestamp(iso);
    if (formatted) {
      elBackupLastMeta.textContent = 'Letztes Backup: ' + formatted;
      elBackupLastMeta.hidden = false;
    } else {
      elBackupLastMeta.textContent = '';
      elBackupLastMeta.hidden = true;
    }
  }

  function collectBackupSummary(storageMap) {
    var activeDecks = 0;
    var archivedDecks = 0;
    var taskCount = 0;
    var trainerName = 'Trainer';
    var trainerLevel = 1;

    try {
      if (storageMap[DECKS_STORAGE_KEY]) {
        var parsedDecks = JSON.parse(storageMap[DECKS_STORAGE_KEY]);
        if (Array.isArray(parsedDecks)) {
          parsedDecks.forEach(function (d) {
            if (!d) return;
            if (d.archived) archivedDecks += 1;
            else activeDecks += 1;
          });
        }
      }
    } catch (e) {}

    try {
      if (storageMap[STORAGE_KEY]) {
        var parsedTasks = JSON.parse(storageMap[STORAGE_KEY]);
        if (Array.isArray(parsedTasks)) taskCount = parsedTasks.length;
      }
    } catch (e) {}

    try {
      if (storageMap['poketask_account_v1']) {
        var parsedAcc = JSON.parse(storageMap['poketask_account_v1']);
        if (parsedAcc && typeof parsedAcc === 'object') {
          if (typeof parsedAcc.name === 'string' && parsedAcc.name.trim()) trainerName = parsedAcc.name.trim();
          if (typeof parsedAcc.xp === 'number' && Progression && typeof Progression.getLevelInfo === 'function') {
            trainerLevel = Progression.getLevelInfo(parsedAcc.xp).level || 1;
          } else if (typeof parsedAcc.level === 'number') {
            trainerLevel = parsedAcc.level;
          }
        }
      }
    } catch (e) {}

    return {
      activeDecks: activeDecks,
      archivedDecks: archivedDecks,
      tasks: taskCount,
      trainerName: trainerName,
      trainerLevel: trainerLevel
    };
  }

  function exportFullBackup() {
    saveDecks();
    saveState();
    if (state.account && Progression && typeof Progression.saveAccount === 'function') {
      Progression.saveAccount(state.account);
    }

    var storageMap = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf('poketask_') === 0 && key !== BACKUP_META_KEY) {
          storageMap[key] = localStorage.getItem(key);
        }
      }
    } catch (e) {}

    var summary = collectBackupSummary(storageMap);
    var nowIso = new Date().toISOString();
    var payload = {
      format: 'poketask-backup',
      version: 1,
      exportedAt: nowIso,
      summary: summary,
      storage: storageMap
    };

    var jsonText = JSON.stringify(payload, null, 2);
    var blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'poketask-backup-' + nowIso.slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

    try { localStorage.setItem(BACKUP_META_KEY, nowIso); } catch (e) {}
    syncLastBackupMetaUi();
    setDevMenuOpen(false);
    showToast('💾 Backup gespeichert (' + summary.activeDecks + ' Decks · ' + summary.tasks + ' Karten)', false);
  }

  function closeBackupRestoreModal() {
    if (!elBackupModal) return;
    elBackupModal.hidden = true;
    pendingBackupData = null;
  }

  function openBackupRestoreModal(fileName, parsed) {
    if (!elBackupModal || !parsed || !parsed.storage) return;
    pendingBackupData = parsed;
    var summary = collectBackupSummary(parsed.storage);
    if (parsed.summary && !summary.tasks && typeof parsed.summary.tasks === 'number') {
      summary = parsed.summary;
    }

    if (elBackupModalFile) {
      var ts = formatBackupTimestamp(parsed.exportedAt);
      elBackupModalFile.textContent = ts ? (fileName + ' · Export vom ' + ts) : fileName;
    }
    if (elBackupModalStats) {
      elBackupModalStats.innerHTML =
        '<div class="backup-stat-box"><span class="backup-stat-label">Aktive Decks</span><span class="backup-stat-val">' + summary.activeDecks + '</span></div>' +
        '<div class="backup-stat-box"><span class="backup-stat-label">Archivierte Decks</span><span class="backup-stat-val">' + summary.archivedDecks + '</span></div>' +
        '<div class="backup-stat-box"><span class="backup-stat-label">Aufgaben-Karten</span><span class="backup-stat-val">' + summary.tasks + '</span></div>' +
        '<div class="backup-stat-box"><span class="backup-stat-label">Trainer</span><span class="backup-stat-val">' + escapeHtml(summary.trainerName) + ' · Lv. ' + summary.trainerLevel + '</span></div>';
    }
    elBackupModal.hidden = false;
  }

  function applyBackupRestore() {
    if (!pendingBackupData || !pendingBackupData.storage) return;
    var storageMap = pendingBackupData.storage;
    var keysToRemove = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('poketask_') === 0 && k !== BACKUP_META_KEY) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(storageMap).forEach(function (k) {
        if (k && k.indexOf('poketask_') === 0 && typeof storageMap[k] === 'string') {
          localStorage.setItem(k, storageMap[k]);
        }
      });
    } catch (err) {
      alert('Backup konnte nicht gespeichert werden (Speicher voll oder blockiert): ' + (err && err.message ? err.message : String(err)));
      return;
    }

    state.filterStatus = 'open';
    state.filterElement = 'all';
    state.filterRarity = 'all';
    state.searchQuery = '';
    state.archiveSearchQuery = '';
    state.archiveMonthFilter = 'all';
    state.editMode = false;
    state.bagVariant = 1;
    state.bagEnabled = false;
    state.cardColorMode = 'category';
    state.deckLayoutMode = 'symmetric';
    state.dockPosition = 'bottom';
    state.uiScale = 100;
    state.deckAccentUi = true;
    state.sortBy = 'manual';

    try {
      var savedBagVar = parseInt(localStorage.getItem('poketask_bag_variant_v1'), 10);
      if (savedBagVar >= 1 && savedBagVar <= 3) state.bagVariant = savedBagVar;
      if (localStorage.getItem(CARD_COLOR_MODE_KEY) === 'skb') state.cardColorMode = 'skb';
      else state.cardColorMode = 'category';
      if (localStorage.getItem(DECK_LAYOUT_MODE_KEY) === 'default') state.deckLayoutMode = 'default';
      else state.deckLayoutMode = 'symmetric';
      state.dockPosition = localStorage.getItem(DOCK_POSITION_KEY) === 'left' ? 'left' : 'bottom';
      var savedUiScaleReset = parseInt(localStorage.getItem(UI_SCALE_KEY), 10);
      if (savedUiScaleReset >= 80 && savedUiScaleReset <= 120) state.uiScale = savedUiScaleReset;
      state.deckAccentUi = state.cardColorMode !== 'skb';
    } catch (e) {}
    try {
      var savedSort = localStorage.getItem(SORT_STORAGE_KEY);
      if (['manual', 'due', 'rarity', 'newest'].indexOf(savedSort) !== -1) state.sortBy = savedSort;
    } catch (e) {}

    if (elCardSortSelect) elCardSortSelect.value = state.sortBy;
    syncSortDropdownUi();
  if (elAppVersionLabel) elAppVersionLabel.textContent = 'CueCards v' + APP_VERSION;
    if (elCardSearchInput) elCardSearchInput.value = '';
    if (elBtnSearchClear) elBtnSearchClear.hidden = true;
    if (elArchiveSearchInput) elArchiveSearchInput.value = '';
    if (elArchiveSearchClear) elArchiveSearchClear.hidden = true;

    document.querySelectorAll('#element-filters .filter-pill').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-element') === 'all');
    });

    state.account = Progression.loadAccount();
    if (elDeckWorkspace) elDeckWorkspace.classList.remove('is-archive-closing', 'is-archive-entering', 'has-archive-preview');
    loadDecks();
    populateDeckSelects();
    syncEditModeUi();
    syncBagButtonUi();
    syncCardColorModeUi();
    syncDeckAccentModeUi();
    syncDeckLayoutModeUi();
    syncDockPositionUi();
    syncUiScaleUi();
    syncTabButtons();
    syncRarityFilterUI();
    loadState();
    initHistory();
    renderProjectDeckBar();
    renderGrid();
    updateHeaderStats();
    updateHydrationUi();
    syncLastBackupMetaUi();

    closeBackupRestoreModal();
    showToast('✅ Backup erfolgreich wiederhergestellt!', true);
  }

  if (elBackupExportBtn) {
    elBackupExportBtn.addEventListener('click', exportFullBackup);
  }
  if (elBackupImportBtn && elBackupImportFile) {
    elBackupImportBtn.addEventListener('click', function () {
      setDevMenuOpen(false);
      elBackupImportFile.value = '';
      elBackupImportFile.click();
    });
    elBackupImportFile.addEventListener('change', function () {
      var file = elBackupImportFile.files && elBackupImportFile.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var parsed = null;
        try {
          parsed = JSON.parse(String(reader.result || ''));
        } catch (e) {
          alert('Die ausgewählte Datei enthält kein gültiges JSON.');
          return;
        }
        if (parsed && Array.isArray(parsed.cards) && Array.isArray(parsed.lists)) {
          alert('Das ist ein Trello-Export. Bitte nutze dafür „📥 Excel / JSON importieren“ im Zahnrad-Menü.');
          return;
        }
        if (!parsed || parsed.format !== 'poketask-backup' || !parsed.storage || typeof parsed.storage !== 'object') {
          alert('Diese Datei ist kein gültiges CueCards-Backup.');
          return;
        }
        var hasKeys = Object.keys(parsed.storage).some(function (k) { return k.indexOf('poketask_') === 0; });
        if (!hasKeys) {
          alert('Das Backup enthält keine CueCards-Daten.');
          return;
        }
        openBackupRestoreModal(file.name, parsed);
      };
      reader.onerror = function () {
        alert('Backup-Datei konnte nicht gelesen werden.');
      };
      reader.readAsText(file, 'utf-8');
    });
  }
  if (elBackupModalBackdrop) elBackupModalBackdrop.addEventListener('click', closeBackupRestoreModal);
  if (elBackupModalClose) elBackupModalClose.addEventListener('click', closeBackupRestoreModal);
  if (elBackupCancelBtn) elBackupCancelBtn.addEventListener('click', closeBackupRestoreModal);
  if (elBackupConfirmBtn) elBackupConfirmBtn.addEventListener('click', applyBackupRestore);

  if (elUndoBtn) elUndoBtn.addEventListener('click', performUndo);
  if (elRedoBtn) elRedoBtn.addEventListener('click', performRedo);

  function hasBlockingOverlayOpen() {
    return (
      (elTutorialOverlay && !elTutorialOverlay.hidden) ||
      (elBackupModal && !elBackupModal.hidden) ||
      (elExcelImportModal && !elExcelImportModal.hidden) ||
      (elShortcutsModal && !elShortcutsModal.hidden) ||
      (elDevMenuPopover && !elDevMenuPopover.hidden) ||
      (elDockCreatePopover && !elDockCreatePopover.hidden) ||
      (elEnergyPopOverlay && !elEnergyPopOverlay.hidden) ||
      (elBoosterModal && !elBoosterModal.hidden) ||
      (elCloudAuthModal && !elCloudAuthModal.hidden) ||
      (elAccountModal && !elAccountModal.hidden) ||
      (elDeckModal && !elDeckModal.hidden) ||
      isBagOpen() ||
      (elModal && !elModal.hidden) ||
      state.forgeOpen
    );
  }

  document.addEventListener('keydown', function (e) {
    if (elTutorialOverlay && !elTutorialOverlay.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTutorial();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (tutorialStepIndex < TUTORIAL_STEPS.length - 1) {
          renderTutorialStep(tutorialStepIndex + 1);
        } else {
          closeTutorial();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (tutorialStepIndex > 0) renderTutorialStep(tutorialStepIndex - 1);
      }
      return;
    }

    if (e.key === 'Escape') {
      if (elBackupModal && !elBackupModal.hidden) {
        closeBackupRestoreModal();
        return;
      }
      if (elExcelImportModal && !elExcelImportModal.hidden) {
        closeExcelImportModal();
        return;
      }
      if (elShortcutsModal && !elShortcutsModal.hidden) {
        closeShortcutsModal();
        return;
      }
      if (elDevMenuPopover && !elDevMenuPopover.hidden) {
        setDevMenuOpen(false);
        return;
      }
      if (elDockCreatePopover && !elDockCreatePopover.hidden) {
        setCreateMenuOpen(false);
        return;
      }
      if (elEnergyPopOverlay && !elEnergyPopOverlay.hidden) {
        hideEnergyCardPop(false);
        return;
      }
      if (elBoosterModal && !elBoosterModal.hidden) {
        closeBoosterModal();
        return;
      }
      if (elCloudAuthModal && !elCloudAuthModal.hidden) {
        closeCloudAuthModal();
        return;
      }
      if (elAccountModal && !elAccountModal.hidden) {
        closeAccountModal();
        return;
      }
      if (elDeckModal && !elDeckModal.hidden) {
        closeDeckModal();
        return;
      }
      if (isBagOpen()) {
        closeItemsModal();
        return;
      }
      if (!elModal.hidden) {
        closeInspector();
        return;
      }
      if (state.forgeOpen) {
        setForgeOpen(false);
        return;
      }
      if (elCardSearchInput && document.activeElement === elCardSearchInput) {
        elCardSearchInput.blur();
        return;
      }
      if (state.editMode) {
        state.editMode = false;
        syncEditModeUi();
      }
      return;
    }

    var target = e.target;
    var isEditable = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    var key = (e.key || '').toLowerCase();

    if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'z' || key === 'y')) {
      if (!isEditable && !hasBlockingOverlayOpen()) {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) {
          performRedo();
        } else {
          performUndo();
        }
      }
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditable) return;
    if (hasBlockingOverlayOpen()) return;

    if (e.key === '?') {
      e.preventDefault();
      openShortcutsModal();
    } else if (key === 'n') {
      e.preventDefault();
      setForgeOpen(true);
    } else if (key === 'd') {
      e.preventDefault();
      openDeckModal(null);
    } else if (key === 'e') {
      e.preventDefault();
      if (elEditModeBtn) elEditModeBtn.click();
    } else if (key === 'f' || key === '/') {
      e.preventDefault();
      if (elCardSearchInput) {
        elCardSearchInput.focus();
        elCardSearchInput.select();
      }
    } else if (key === 'h') {
      e.preventDefault();
      closeArchiveAnimated(function () {
        state.filterStatus = 'today';
        syncTabButtons();
        renderGrid();
      });
    } else if (key === 'a') {
      e.preventDefault();
      closeArchiveAnimated(function () {
        state.filterStatus = 'open';
        syncTabButtons();
        renderGrid();
      });
    } else if (key === 'b') {
      e.preventDefault();
      closeArchiveAnimated(function () {
        state.filterStatus = 'done';
        syncTabButtons();
        renderGrid();
      });
    } else if (key === '0') {
      e.preventDefault();
      if (state.filterStatus === 'archive') {
        shakeArchiveStrap();
      } else {
        var prevActiveId0 = state.activeDeckId;
        closingAnimDeckId = (prevActiveId0 && prevActiveId0 !== 'unassigned' && prevActiveId0 !== 'all') ? prevActiveId0 : null;
        closedHoverLockDeckId = null;
        state.activeDeckId = (prevActiveId0 === 'all') ? 'unassigned' : 'all';
        if (state.filterStatus === 'today') {
          state.filterStatus = 'open';
          syncTabButtons();
        }
        saveDecks();
        renderGrid();
      }
    } else if (key >= '1' && key <= '9') {
      var idx = parseInt(key, 10) - 1;
      var activeDecks = getActiveDecks();
      var targetDeck = activeDecks && activeDecks[idx];
      if (targetDeck && elProjectDeckList) {
        if (!elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + targetDeck.id + '"]')) {
          ensureDeckVisibleInBar(targetDeck.id);
          renderProjectDeckBar();
        }
        var deckBox = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + targetDeck.id + '"]');
        if (deckBox) {
          e.preventDefault();
          deckBox.click();
        }
      }
    }
  });

  function syncOpenFolderBtnState(inputEl, btnEl) {
    if (!btnEl) return;
    var hasVal = !!(inputEl && inputEl.value.trim());
    btnEl.classList.toggle('is-empty', !hasVal);
  }

  function openProjectFolder(rawPath) {
    var clean = (rawPath || '').trim();
    if (!clean) {
      showToast('Bitte zuerst einen Ordnerpfad oder Link eintragen.', false);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).catch(function () {});
    } else {
      try {
        var ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) {}
    }
    showToast('📋 Ordnerpfad kopiert!', true);
  }

  if (elInputFolder) {
    elInputFolder.addEventListener('input', function () {
      syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);
    });
  }
  if (elForgeOpenFolderBtn) {
    elForgeOpenFolderBtn.addEventListener('click', function () {
      openProjectFolder(elInputFolder ? elInputFolder.value : '');
    });
  }

  if (elModalTitleInput) {
    elModalTitleInput.addEventListener('input', function () {
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      if (!task) return;
      task.title = elModalTitleInput.value.trim() || 'Aufgabe';
      saveState();
      refreshInspectorCardPreview(task);
    });
  }

  if (elModalFolderInput) {
    elModalFolderInput.addEventListener('input', function () {
      syncOpenFolderBtnState(elModalFolderInput, elModalOpenFolderBtn);
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      if (!task) return;
      task.folderPath = elModalFolderInput.value.trim();
      if (elViewOpenFolderBtn) elViewOpenFolderBtn.hidden = !task.folderPath;
      saveState();
    });
  }
  if (elModalDeckSelect) {
    elModalDeckSelect.addEventListener('change', function () {
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      if (!task) return;
      task.deckId = elModalDeckSelect.value;
      saveState();
      renderProjectDeckBar();
      renderGrid();
    });
  }
  if (elModalDueDateInput) {
    var onModalDueChange = function () {
      syncDueClearBtn(elModalDueDateInput, elModalClearDueBtn);
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      if (!task) return;
      task.dueDate = elModalDueDateInput.value || '';
      saveState();
      renderGrid();
      renderInspectorContent();
    };
    elModalDueDateInput.addEventListener('change', onModalDueChange);
    elModalDueDateInput.addEventListener('input', onModalDueChange);
    if (elModalClearDueBtn) {
      elModalClearDueBtn.addEventListener('click', function () {
        elModalDueDateInput.value = '';
        onModalDueChange();
      });
    }
  }
  if (elModalOpenFolderBtn) {
    elModalOpenFolderBtn.addEventListener('click', function () {
      openProjectFolder(elModalFolderInput ? elModalFolderInput.value : '');
    });
  }
  if (elViewOpenFolderBtn) {
    elViewOpenFolderBtn.addEventListener('click', function () {
      var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
      openProjectFolder(task ? task.folderPath : '');
    });
  }

  if (elModalCategoryPicker) {
    elModalCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var task = state.tasks.find(function (t) { return t.id === state.selectedTaskId; });
        if (!task) return;
        task.element = btn.getAttribute('data-element') || 'grafik';
        elModalCategoryPicker.querySelectorAll('.is-type-pill').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        saveState();
        refreshInspectorCardPreview(task);
      });
    });
  }

  function renderAvatarInto(el, account) {
    if (!el) return;
    var acc = account || state.account;
    var av = acc && acc.avatar ? acc.avatar : '🔴';
    if (Progression.isImageAvatar && Progression.isImageAvatar(av)) {
      var z = (acc && typeof acc.avatarZoom === 'number') ? acc.avatarZoom : 1;
      var ox = (acc && typeof acc.avatarOffsetX === 'number') ? acc.avatarOffsetX : 0;
      var oy = (acc && typeof acc.avatarOffsetY === 'number') ? acc.avatarOffsetY : 0;
      el.style.overflow = 'hidden';
      el.innerHTML = '<img src="' + escapeHtml(av) + '" alt="' + escapeHtml((acc && acc.name) || 'Profil') + '" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;transform:scale(' + z + ') translate(' + ox + '%, ' + oy + '%);" draggable="false" />';
    } else {
      el.style.overflow = '';
      el.textContent = av;
    }
  }

  function triggerDiscardFlipSlam() {
    if (!elDiscardDock) return;
    elDiscardDock.classList.remove('is-flip-slam');
    void elDiscardDock.offsetWidth;
    elDiscardDock.classList.add('is-flip-slam');
    setTimeout(function () {
      if (elDiscardDock) elDiscardDock.classList.remove('is-flip-slam');
    }, 650);
  }

  function completeTaskToBinder(task, originEl, toastMsg, skipFlip) {
    if (!task) return;
    task.status = 'done';
    task.moves.forEach(function (m) { m.done = true; });
    if (originEl) burstSparkles(originEl);
    if (!task.xpAwarded) {
      var baseXp = (task.rarity || 1) * 25;
      var mult = task.doubleXp ? 2 : 1;
      var earnedXp = baseXp * mult;
      task.xpAwarded = true;
      task.doubleXp = false;
      if (state.account) {
        state.account.totalCompleted = (state.account.totalCompleted || 0) + 1;
        if (Progression.recordTaskCompletion) {
          Progression.recordTaskCompletion(state.account, task, earnedXp);
        } else {
          Progression.saveAccount(state.account);
        }
      }
      handleXpGain(earnedXp, '+' + earnedXp + ' XP' + (mult > 1 ? ' (🪙 2× Boost!)' : ''));
    }
    if (toastMsg) {
      showToast(toastMsg, false);
    }
    saveState();
    renderGrid();
    if (!skipFlip) triggerDiscardFlipSlam();
  }

  function sendTaskToBinder(taskId, skipFlip) {
    var task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;
    if (task.status === 'done') {
      showToast('📥 "' + task.title + '" liegt bereits im Binder.', false);
      return;
    }
    completeTaskToBinder(task, elDiscardBtn, '📥 "' + task.title + '" in den Binder abgelegt!', skipFlip);
  }

  elModalCompleteBtn.addEventListener('click', function () {
    closeInspector();
  });

  elModalDeleteBtn.addEventListener('click', function () {
    state.tasks = state.tasks.filter(function (t) { return t.id !== state.selectedTaskId; });
    saveState();
    renderGrid();
    closeInspector();
  });

  // Account-Modal Steuerung
  function renderAccountModal() {
    if (!state.account) return;
    var info = Progression.getLevelInfo(state.account.xp);
    renderAvatarInto(elAccountHeroAvatar, state.account);
    elAccountRankBadge.textContent = info.rank;
    elAccountLevelBadge.textContent = 'Level ' + info.level;
    elAccountXpFill.style.width = info.pct + '%';
    elAccountXpNote.textContent = info.xpInLevel + ' / ' + info.xpForNext + ' XP bis Level ' + (info.level + 1) + ' (+1 Item-Pack)';
    elAccountNameInput.value = state.account.name;
    elAccountStatCompleted.textContent = String(state.account.totalCompleted || 0);
    elAccountStatStreak.textContent = '🔥 ' + state.account.streak + 'd';
    elAccountStatShield.textContent = state.account.streakShield ? '🛡 Aktiv' : 'Aus';

    elAccountAvatarPicker.innerHTML = Progression.AVATARS.map(function (av) {
      var sel = av === state.account.avatar ? ' is-selected' : '';
      return '<button type="button" class="avatar-choice-btn' + sel + '" data-avatar="' + escapeHtml(av) + '">' + av + '</button>';
    }).join('');

    elAccountAvatarPicker.querySelectorAll('.avatar-choice-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.account.avatar = btn.getAttribute('data-avatar');
        Progression.saveAccount(state.account);
        updateHeaderStats();
        renderAccountModal();
      });
    });
  }

  function setBackupStatus(msg, isError) {
    if (!elBackupStatus) return;
    elBackupStatus.textContent = msg || '';
    elBackupStatus.classList.toggle('is-error', !!isError);
    elBackupStatus.hidden = !msg;
  }

  function exportBackupJson() {
    var payload = {
      app: 'poketask-pocket-orga',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks: state.tasks,
      decks: state.decks,
      activeDeckId: state.activeDeckId,
      stagedDiscardIds: state.stagedDiscardIds || [],
      account: state.account
    };
    var jsonStr = JSON.stringify(payload, null, 2);
    var blob = new Blob([jsonStr], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var stamp = new Date().toISOString().slice(0, 10);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'poketask-backup-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setBackupStatus('✓ Backup gespeichert (' + state.tasks.length + ' Karten, ' + state.decks.length + ' Decks)', false);
  }

  function importBackupJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (e) {
        setBackupStatus('Ungültige Backup-Datei (kein gültiges CueCards-JSON).', true);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
        setBackupStatus('Ungültige Backup-Datei (kein gültiges CueCards-JSON).', true);
        return;
      }
      var deckCount = (Array.isArray(parsed.decks) && parsed.decks.length > 0) ? parsed.decks.length : state.decks.length;
      if (!window.confirm('Aktuellen Stand mit diesem Backup ersetzen? (' + parsed.tasks.length + ' Karten, ' + deckCount + ' Decks)')) {
        return;
      }

      if (Array.isArray(parsed.decks) && parsed.decks.length > 0) {
        state.decks = parsed.decks;
        saveDecks();
      }
      state.tasks = parsed.tasks.map(function (t) {
        if (t && t.element === 'kampagne') t.element = 'grafik';
        migrateTaskRarity(t);
        if (t && t.deckId && !getDeckById(t.deckId)) t.deckId = '';
        if (t && !t.deckId) t.deckId = '';
        return t;
      });
      state.activeDeckId = (parsed.activeDeckId === 'all' || parsed.activeDeckId === 'unassigned' || getDeckById(parsed.activeDeckId))
        ? parsed.activeDeckId
        : 'all';
      saveDecks();

      state.stagedDiscardIds = Array.isArray(parsed.stagedDiscardIds)
        ? parsed.stagedDiscardIds.filter(function (id) {
            return state.tasks.some(function (t) { return t.id === id && t.status === 'open'; }) || isEnergyIdInAccount(id);
          })
        : [];
      saveState();
      ensureCustomPalettes();

      if (parsed.account && typeof parsed.account === 'object') {
        Progression.saveAccount(parsed.account);
        state.account = Progression.loadAccount();
      }

      populateDeckSelects();
      updateHydrationUi();
      renderAccountModal();
      renderGrid();
      setBackupStatus('✓ Backup wiederhergestellt (' + state.tasks.length + ' Karten, ' + state.decks.length + ' Decks)', false);
    };
    reader.onerror = function () {
      setBackupStatus('Backup-Datei konnte nicht gelesen werden.', true);
    };
    reader.readAsText(file);
  }

  function openAccountModal() {
    setBackupStatus('', false);
    renderAccountModal();
    elAccountModal.hidden = false;
  }

  function closeAccountModal() {
    elAccountModal.hidden = true;
  }

  if (elAccountBtn) elAccountBtn.addEventListener('click', openAccountModal);
  if (elAccountBackdrop) elAccountBackdrop.addEventListener('click', closeAccountModal);
  if (elAccountClose) elAccountClose.addEventListener('click', closeAccountModal);
  if (elExportBackupBtn) elExportBackupBtn.addEventListener('click', exportBackupJson);
  if (elImportBackupBtn && elBackupFileInput) {
    elImportBackupBtn.addEventListener('click', function () {
      elBackupFileInput.value = '';
      elBackupFileInput.click();
    });
    elBackupFileInput.addEventListener('change', function () {
      if (elBackupFileInput.files && elBackupFileInput.files[0]) {
        importBackupJson(elBackupFileInput.files[0]);
      }
    });
  }
  if (elCardSearchInput) {
    elCardSearchInput.addEventListener('input', function () {
      state.searchQuery = elCardSearchInput.value || '';
      if (elSearchClearBtn) elSearchClearBtn.hidden = !state.searchQuery.length;
      renderGrid();
    });
    elCardSearchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && elCardSearchInput.value) {
        elCardSearchInput.value = '';
        state.searchQuery = '';
        if (elSearchClearBtn) elSearchClearBtn.hidden = true;
        renderGrid();
      }
    });
  }
  if (elSearchClearBtn) {
    elSearchClearBtn.addEventListener('click', function () {
      if (elCardSearchInput) {
        elCardSearchInput.value = '';
        elCardSearchInput.focus();
      }
      state.searchQuery = '';
      elSearchClearBtn.hidden = true;
      renderGrid();
    });
  }
  if (elCardSortSelect) {
    elCardSortSelect.addEventListener('change', function () {
      var nextSort = elCardSortSelect.value;
      if (['manual', 'due', 'rarity', 'newest'].indexOf(nextSort) === -1) nextSort = 'manual';
      state.sortBy = nextSort;
      syncSortDropdownUi();
      try {
        localStorage.setItem(SORT_STORAGE_KEY, nextSort);
      } catch (e) {}
      renderGrid();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elSortDropdownBtn && elSortDropdownMenu) {
    elSortDropdownBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = elSortDropdownMenu.hidden;
      elSortDropdownMenu.hidden = !willOpen;
      elSortDropdownBtn.classList.toggle('is-open', willOpen);
      elSortDropdownBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
    elSortDropdownMenu.querySelectorAll('.sort-dropdown-option').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var val = btn.getAttribute('data-sort') || 'manual';
        if (elCardSortSelect) {
          elCardSortSelect.value = val;
          elCardSortSelect.dispatchEvent(new Event('change'));
        }
        syncSortDropdownUi();
        closeSortDropdown();
      });
    });
    document.addEventListener('click', function (e) {
      if (elSortDropdownWrap && !elSortDropdownWrap.contains(e.target)) {
        closeSortDropdown();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && elSortDropdownMenu && !elSortDropdownMenu.hidden) {
        closeSortDropdown();
      }
    });
  }
  if (elAccountNameInput) {
    elAccountNameInput.addEventListener('input', function () {
      if (!state.account) return;
      state.account.name = elAccountNameInput.value.trim() || 'Trainer';
      Progression.saveAccount(state.account);
      updateHeaderStats();
    });
  }

  // Item-Beutel Steuerung
  function consumeItemById(itemId) {
    if (!state.account) return;
    state.account.inventory = state.account.inventory.filter(function (it) { return it.id !== itemId; });
    Progression.saveAccount(state.account);
    updateHeaderStats();
  }

  function applyTaskItem(item, targetTaskId) {
    var task = state.tasks.find(function (t) { return t.id === targetTaskId; });
    if (!task) return;

    if (item.type === 'rare_candy') {
      var nextRarity = Math.min(6, (task.rarity || 1) + 2);
      Engine.applyRarityToTask(task, nextRarity);
      var rMeta = Engine.RARITIES[nextRarity] || Engine.RARITIES[1];
      showToast('🍬 Sonderbonbon! „' + task.title + '“ ist jetzt ' + rMeta.symbol + ' ' + rMeta.name + '!', true);
    } else if (item.type === 'amulet_coin') {
      task.doubleXp = true;
      showToast('🪙 Münzamulett auf „' + task.title + '“ geheftet (2× XP)!', false);
    }

    consumeItemById(item.id);
    saveState();
    renderGrid();
    burstSparkles(elItemsModal);
    state.pendingTargetItemId = null;
    renderItemsModal();
  }

  function openTargetPickerForItem(item) {
    var openTasks = state.tasks.filter(function (t) { return t.status === 'open'; });
    if (openTasks.length === 0) {
      showToast('Keine offenen Aufgaben-Karten im Deck!', false);
      return;
    }
    var meta = Progression.ITEM_CATALOG[item.type];
    state.pendingTargetItemId = item.id;
    elItemTargetTitle.textContent = meta.icon + ' ' + meta.name + ' — Offene Karte wählen:';
    elItemTargetList.innerHTML = openTasks.map(function (t) {
      var rMeta = Engine.RARITIES[t.rarity] || Engine.RARITIES[1];
      return (
        '<button type="button" class="target-task-btn" data-target-task-id="' + escapeHtml(t.id) + '">' +
          '<span class="target-task-title">' + escapeHtml(t.title) + '</span>' +
          '<span class="target-task-meta">' + rMeta.symbol + ' Lv.' + t.rarity + (t.doubleXp ? ' · 🪙' : '') + '</span>' +
        '</button>'
      );
    }).join('');

    elItemTargetList.querySelectorAll('.target-task-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTaskItem(item, btn.getAttribute('data-target-task-id'));
      });
    });
    elItemTargetPicker.hidden = false;
  }

  function playItem(item) {
    if (!item || !state.account) return;
    if (item.type === 'potion') {
      state.account.streakShield = true;
      consumeItemById(item.id);
      burstSparkles(elBagEdgeBtn || elAccountBtn);
      showToast('🧪 Trank eingesetzt! Dein Tages-Streak ist jetzt geschützt.', false);
      renderItemsModal();
      return;
    }

    if (item.type === 'escape_rope') {
      var openTasks = state.tasks.filter(function (t) { return t.status === 'open'; });
      if (openTasks.length === 0) {
        showToast('Keine offenen Aufgaben-Karten zum Ziehen vorhanden!', false);
        return;
      }
      openTasks.sort(function (a, b) {
        return getRemainingHp(a) - getRemainingHp(b);
      });
      var pool = openTasks.slice(0, Math.min(3, openTasks.length));
      var picked = pool[Math.floor(Math.random() * pool.length)];
      consumeItemById(item.id);
      closeItemsModal();
      showToast('🪢 Fluchtseil! Fokus auf: „' + picked.title + '“', false);
      openInspector(picked.id);
      return;
    }

    if (item.type === 'rare_candy' || item.type === 'amulet_coin') {
      openTargetPickerForItem(item);
    }
  }

  var BAG_POCKETS = ['items', 'boosters'];
  var BAG_POCKET_LABELS = {
    items: 'Items',
    boosters: 'Booster'
  };

  function getBagRowsForPocket(pocket) {
    if (!state.account) return [];
    if (pocket === 'items') {
      var groups = {};
      var order = [];
      (state.account.inventory || []).forEach(function (it) {
        var meta = Progression.ITEM_CATALOG[it.type];
        if (!meta) return;
        if (!groups[it.type]) {
          groups[it.type] = {
            key: it.type,
            kind: 'item',
            type: it.type,
            count: 0,
            firstItem: it,
            icon: meta.icon,
            name: meta.name,
            desc: meta.desc,
            actionLabel: '✦ Einsetzen',
            canUse: true
          };
          order.push(it.type);
        }
        groups[it.type].count += 1;
      });
      return order.map(function (k) { return groups[k]; });
    }

    if (pocket === 'boosters') {
      var packs = state.account.packsAvailable || 0;
      return [{
        key: 'daily_booster',
        kind: 'booster',
        count: packs,
        icon: '🎁',
        name: 'SKB Item-Booster',
        desc: 'Enthält 2 zufällige TCG Item-Karten + 1 Kastell Wasser-Energie. Täglich gratis + Bonus beim Level-Up!',
        actionLabel: '✦ Booster aufreißen',
        canUse: packs > 0
      }];
    }

    var energyInv = Array.isArray(state.account.energyInventory) ? state.account.energyInventory : [];
    var waterMeta = Progression.ENERGY_CATALOG.water_energy;
    return [{
      key: 'water_energy',
      kind: 'energy',
      type: 'water_energy',
      count: energyInv.length,
      firstEnergy: energyInv[0] || null,
      icon: waterMeta.icon,
      name: waterMeta.name,
      desc: waterMeta.desc,
      actionLabel: '✦ Trinken (+100%)',
      canUse: energyInv.length > 0,
      showPreviewBtn: true
    }];
  }

  function isBagOpen() {
    return !!(elItemsModal && elItemsModal.classList.contains('is-open'));
  }

  function updateBagFooter(selectedRow) {
    if (!selectedRow) {
      elBagPreviewName.textContent = 'Fach ist leer';
      elBagPreviewDesc.textContent = 'Öffne im Booster-Fach neue Packs oder sammle XP durch Aufgaben, um weitere Item-Karten zu ziehen.';
      elBagActionBtn.textContent = '🎁 Zu den Boostern';
      elBagActionBtn.disabled = false;
      elBagActionBtn.dataset.emptyGoto = 'boosters';
      if (elBagPreviewCardBtn) elBagPreviewCardBtn.hidden = true;
      return;
    }
    delete elBagActionBtn.dataset.emptyGoto;
    elBagPreviewName.textContent = selectedRow.name;
    elBagPreviewDesc.textContent = selectedRow.desc;
    elBagActionBtn.textContent = selectedRow.actionLabel;
    elBagActionBtn.disabled = !selectedRow.canUse;
    if (elBagPreviewCardBtn) elBagPreviewCardBtn.hidden = !selectedRow.showPreviewBtn;
  }

  function renderItemsModal() {
    if (!state.account) return;
    var packs = state.account.packsAvailable || 0;
    var lvlInfo = Progression.getLevelInfo(state.account.xp);
    if (elBagXpReadout) {
      elBagXpReadout.textContent = 'XP ' + lvlInfo.totalXp + ' · Lv. ' + lvlInfo.level;
    }
    if (elBagPackPill) {
      elBagPackPill.hidden = packs <= 0;
      if (packs > 0) elBagPackPill.textContent = '🎁 ' + packs + (packs === 1 ? ' Pack' : ' Packs');
    }
    if (elBagBoosterDot) elBagBoosterDot.hidden = packs <= 0;

    elItemTargetPicker.hidden = true;
    state.pendingTargetItemId = null;

    if (elBagPocketLabel) {
      elBagPocketLabel.textContent = BAG_POCKET_LABELS[state.bagPocket] || 'Items';
    }
    if (elBagPocketTabs) {
      elBagPocketTabs.querySelectorAll('.bag-tab-btn').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-pocket') === state.bagPocket);
      });
    }
    syncBagWatermark();

    var rows = getBagRowsForPocket(state.bagPocket);
    if (rows.length === 0) {
      state.selectedBagKey = null;
      elBagItemList.innerHTML = '<div class="items-empty">Keine Items in diesem Fach. Wechsle zu „Booster“, um neue Item-Karten zu ziehen!</div>';
      updateBagFooter(null);
      return;
    }

    var selectedRow = rows.find(function (r) { return r.key === state.selectedBagKey; });
    if (!selectedRow) {
      selectedRow = rows[0];
      state.selectedBagKey = selectedRow.key;
    }

    elBagItemList.innerHTML = rows.map(function (r) {
      var isSel = r.key === state.selectedBagKey ? ' is-selected' : '';
      return (
        '<button type="button" class="swsh-row' + isSel + '" data-bag-key="' + escapeHtml(r.key) + '" role="option" aria-selected="' + (isSel ? 'true' : 'false') + '">' +
          '<span class="swsh-row-icon">' + r.icon + '</span>' +
          '<span class="swsh-row-name">' + escapeHtml(r.name) + '</span>' +
          '<span class="swsh-row-qty">× ' + r.count + '</span>' +
        '</button>'
      );
    }).join('');

    elBagItemList.querySelectorAll('.swsh-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedBagKey = btn.getAttribute('data-bag-key');
        elItemTargetPicker.hidden = true;
        renderItemsModal();
      });
    });

    updateBagFooter(selectedRow);
  }

  function switchBagPocket(nextPocket) {
    if (BAG_POCKETS.indexOf(nextPocket) === -1 || state.bagPocket === nextPocket) return;
    state.bagPocket = nextPocket;
    state.selectedBagKey = null;
    renderItemsModal();
  }

  function stepBagPocket(dir) {
    var idx = BAG_POCKETS.indexOf(state.bagPocket);
    var nextIdx = (idx + dir + BAG_POCKETS.length) % BAG_POCKETS.length;
    switchBagPocket(BAG_POCKETS[nextIdx]);
  }

  var activeBagWmAnims = [];
  var bagWmSeq = 0;
  var currentWmAngle = 'front';
  var currentWmOpen = false;
  var lastBagWatermarkKey = '';

  function getWmPair(angle) {
    return angle === 'side'
      ? { closed: elBagWmSideClosed, open: elBagWmSideOpen }
      : { closed: elBagWmFrontClosed, open: elBagWmFrontOpen };
  }

  function cancelBagWmAnims() {
    while (activeBagWmAnims.length) {
      try { activeBagWmAnims.pop().cancel(); } catch (e) {}
    }
  }

  function applyWmState(angle, isOpen) {
    if (!elBagWatermarkRig) return;
    var active = getWmPair(angle);
    var inactive = getWmPair(angle === 'side' ? 'front' : 'side');
    if (inactive.closed) inactive.closed.style.opacity = '0';
    if (inactive.open) inactive.open.style.opacity = '0';
    if (active.closed) active.closed.style.opacity = isOpen ? '0' : '1';
    if (active.open) active.open.style.opacity = isOpen ? '1' : '0';
    elBagWatermarkRig.style.transform = 'rotateY(0deg) scale(1)';
  }

  function runWmAnim(el, keyframes, duration) {
    if (!el || typeof el.animate !== 'function') return null;
    var anim = el.animate(keyframes, { duration: duration, fill: 'forwards' });
    activeBagWmAnims.push(anim);
    return anim;
  }

  function syncBagWatermark() {
    if (!elBagWatermarkRig || !elBagWmFrontClosed || !elBagWmFrontOpen || !elBagWmSideClosed || !elBagWmSideOpen) return;
    var open = isBagOpen();
    var key = open ? state.bagPocket : 'closed';
    if (key === lastBagWatermarkKey) return;
    lastBagWatermarkKey = key;

    bagWmSeq += 1;
    var seq = bagWmSeq;
    cancelBagWmAnims();

    var prevAngle = currentWmAngle;
    var prevOpen = currentWmOpen;
    var nextAngle = open ? (state.bagPocket === 'boosters' ? 'side' : 'front') : prevAngle;
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || typeof elBagWatermarkRig.animate !== 'function') {
      currentWmAngle = nextAngle;
      currentWmOpen = open;
      applyWmState(nextAngle, open);
      return;
    }

    var prevPair = getWmPair(prevAngle);
    var nextPair = getWmPair(nextAngle);
    var mainAnim = null;

    if (!open) {
      currentWmOpen = false;
      applyWmState(prevAngle, prevOpen);
      if (!prevOpen) return;
      if (prevPair.closed) prevPair.closed.style.opacity = '1';
      mainAnim = runWmAnim(prevPair.open, [
        { opacity: 1, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
        { opacity: 0 }
      ], 160);
      if (mainAnim) {
        mainAnim.onfinish = function () {
          if (seq !== bagWmSeq) return;
          cancelBagWmAnims();
          applyWmState(prevAngle, false);
        };
      }
      return;
    }

    if (!prevOpen) {
      currentWmAngle = nextAngle;
      currentWmOpen = true;
      applyWmState(nextAngle, false);
      mainAnim = runWmAnim(elBagWatermarkRig, [
        { offset: 0.00, transform: 'rotateY(10deg)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { offset: 1.00, transform: 'rotateY(0deg)' }
      ], 320);
      runWmAnim(nextPair.closed, [
        { offset: 0.00, opacity: 1 },
        { offset: 0.72, opacity: 1 },
        { offset: 1.00, opacity: 0 }
      ], 320);
      runWmAnim(nextPair.open, [
        { offset: 0.00, opacity: 0 },
        { offset: 0.35, opacity: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { offset: 0.88, opacity: 1 },
        { offset: 1.00, opacity: 1 }
      ], 320);
      if (mainAnim) {
        mainAnim.onfinish = function () {
          if (seq !== bagWmSeq) return;
          cancelBagWmAnims();
          applyWmState(nextAngle, true);
        };
      }
      return;
    }

    if (prevAngle !== nextAngle) {
      var dir = nextAngle === 'side' ? 1 : -1;
      currentWmAngle = nextAngle;
      currentWmOpen = true;
      applyWmState(prevAngle, true);

      mainAnim = runWmAnim(elBagWatermarkRig, [
        { offset: 0.00, transform: 'rotateY(0deg) scale(1)', easing: 'cubic-bezier(0.4, 0, 1, 1)' },
        { offset: 0.20, transform: 'rotateY(' + (-dir * 5) + 'deg) scale(0.996)', easing: 'cubic-bezier(0.5, 0, 1, 0.5)' },
        { offset: 0.499, transform: 'rotateY(' + (-dir * 18) + 'deg) scale(0.99)' },
        { offset: 0.501, transform: 'rotateY(' + (dir * 16) + 'deg) scale(0.99)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { offset: 1.00, transform: 'rotateY(0deg) scale(1)' }
      ], 460);

      runWmAnim(prevPair.open, [
        { offset: 0.00, opacity: 1, easing: 'ease-in' },
        { offset: 0.22, opacity: 0 },
        { offset: 1.00, opacity: 0 }
      ], 460);

      runWmAnim(prevPair.closed, [
        { offset: 0.00, opacity: 0 },
        { offset: 0.14, opacity: 1 },
        { offset: 0.499, opacity: 1 },
        { offset: 0.501, opacity: 0 },
        { offset: 1.00, opacity: 0 }
      ], 460);

      runWmAnim(nextPair.closed, [
        { offset: 0.00, opacity: 0 },
        { offset: 0.499, opacity: 0 },
        { offset: 0.501, opacity: 1 },
        { offset: 0.86, opacity: 1 },
        { offset: 1.00, opacity: 0 }
      ], 460);

      runWmAnim(nextPair.open, [
        { offset: 0.00, opacity: 0 },
        { offset: 0.68, opacity: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { offset: 0.92, opacity: 1 },
        { offset: 1.00, opacity: 1 }
      ], 460);

      if (mainAnim) {
        mainAnim.onfinish = function () {
          if (seq !== bagWmSeq) return;
          cancelBagWmAnims();
          applyWmState(nextAngle, true);
        };
      }
      return;
    }

    // Fallback bei gleichem Blickwinkel: ruhiges Neigen ohne Hüpfen
    currentWmOpen = true;
    applyWmState(nextAngle, true);
    mainAnim = runWmAnim(elBagWatermarkRig, [
      { offset: 0.00, transform: 'rotateY(0deg)', easing: 'ease-in-out' },
      { offset: 0.45, transform: 'rotateY(6deg)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { offset: 1.00, transform: 'rotateY(0deg)' }
    ], 300);

    runWmAnim(nextPair.closed, [
      { offset: 0.00, opacity: 0 },
      { offset: 0.28, opacity: 1 },
      { offset: 0.80, opacity: 1 },
      { offset: 1.00, opacity: 0 }
    ], 300);

    runWmAnim(nextPair.open, [
      { offset: 0.00, opacity: 1, easing: 'ease-in' },
      { offset: 0.38, opacity: 0 },
      { offset: 0.52, opacity: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      { offset: 0.90, opacity: 1 },
      { offset: 1.00, opacity: 1 }
    ], 300);

    if (mainAnim) {
      mainAnim.onfinish = function () {
        if (seq !== bagWmSeq) return;
        cancelBagWmAnims();
        applyWmState(nextAngle, true);
      };
    }
  }

  function syncBagButtonUi() {
    var open = isBagOpen();
    var v = state.bagVariant || 1;
    var enabled = state.bagEnabled !== false;
    if (elBagEdgeImg) {
      elBagEdgeImg.src = 'assets/bag/' + (open ? 'open-' : 'closed-') + v + '.png';
    }
    syncBagWatermark();
    if (elBagEdgeDock) {
      elBagEdgeDock.hidden = !enabled;
      elBagEdgeDock.classList.toggle('is-bag-open', open && enabled);
    }
    if (elBagVariantBtn) {
      elBagVariantBtn.textContent = 'V' + v;
    }
    if (elBagToggleBtn) {
      elBagToggleBtn.textContent = enabled ? '🎒 Rucksack: An' : '🎒 Rucksack: Aus';
      elBagToggleBtn.setAttribute('aria-pressed', String(enabled));
    }
  }

  function syncCardColorModeUi() {
    var isCat = state.cardColorMode === 'category';
    var isSkb = !isCat;
    document.body.classList.toggle('is-card-category-gradient', isCat);
    if (elCardColorModeBtn) {
      var titleColor = 'SKB Theme';
      var descColor = isSkb
        ? 'Karten & Oberfläche einheitlich in SKB-Rot'
        : 'Karten zeigen ihre Kategorie-Farbe';
      elCardColorModeBtn.setAttribute('data-hover-title', titleColor);
      elCardColorModeBtn.setAttribute('data-hover-desc', descColor);
      elCardColorModeBtn.title = titleColor;
      elCardColorModeBtn.setAttribute('aria-label', titleColor);
      elCardColorModeBtn.setAttribute('aria-pressed', String(isSkb));
      elCardColorModeBtn.classList.toggle('is-active', isSkb);
      if (hoveredDevMenuBtn === elCardColorModeBtn) updateDevMenuHoverInfo(elCardColorModeBtn);
    }
  }

  function getUiDeckAccentColor() {
    var deck = (state.activeDeckId && state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned')
      ? getDeckById(state.activeDeckId)
      : null;
    if (!deck) {
      var activeDecks = getActiveDecks();
      if (activeDecks && activeDecks.length > 0) deck = activeDecks[0];
    }
    return (deck && deck.color) ? deck.color : '#CD1719';
  }

  function computeKbAccentFilter(hexColor) {
    var hex = String(hexColor || '').trim().replace(/^#/, '');
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return 'none';
    var r = parseInt(hex.slice(0, 2), 16) / 255;
    var g = parseInt(hex.slice(2, 4), 16) / 255;
    var b = parseInt(hex.slice(4, 6), 16) / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var d = max - min;
    var l = (max + min) / 2;
    var s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    var sPct = s * 100;
    if (sPct < 12) return 'grayscale(1)';
    var h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    var hueDelta = Math.round(((h - 359 + 540) % 360) - 180);
    var satRatio = Math.max(0.45, Math.min(1.55, sPct / 80));
    return 'hue-rotate(' + hueDelta + 'deg) saturate(' + satRatio.toFixed(2) + ')';
  }

  function applyUiDeckAccentVars() {
    var c = getUiDeckAccentColor();
    document.documentElement.style.setProperty('--ui-deck-color', c);
    document.documentElement.style.setProperty('--kb-accent-filter', computeKbAccentFilter(c));
  }

  function syncDeckAccentModeUi() {
    var isDeckAccent = state.cardColorMode !== 'skb';
    state.deckAccentUi = isDeckAccent;
    applyUiDeckAccentVars();
    document.body.classList.toggle('is-deck-accent-ui', isDeckAccent);
    if (elDeckAccentModeBtn) {
      var titleAccent = 'Farben Theme';
      var descAccent = isDeckAccent
        ? 'Karten in Kategorie-Farben & UI in Deck-Farbe'
        : 'SKB-Modus aktiv';
      elDeckAccentModeBtn.setAttribute('data-hover-title', titleAccent);
      elDeckAccentModeBtn.setAttribute('data-hover-desc', descAccent);
      elDeckAccentModeBtn.title = titleAccent;
      elDeckAccentModeBtn.setAttribute('aria-label', titleAccent);
      elDeckAccentModeBtn.setAttribute('aria-pressed', String(isDeckAccent));
      elDeckAccentModeBtn.classList.toggle('is-active', isDeckAccent);
      if (hoveredDevMenuBtn === elDeckAccentModeBtn) updateDevMenuHoverInfo(elDeckAccentModeBtn);
    }
  }

  function syncDeckLayoutModeUi() {
    var isSym = state.deckLayoutMode === 'symmetric';
    document.body.classList.toggle('is-symmetric-deck-bar', isSym);
    if (elDeckLayoutModeBtn) {
      var titleLayout = 'Deckleiste umschalten';
      var descLayout = isSym
        ? 'Zentrierte Deck-Leiste mit Stickern rechts'
        : 'Kompakte Deck-Leiste links';
      elDeckLayoutModeBtn.setAttribute('data-hover-title', titleLayout);
      elDeckLayoutModeBtn.setAttribute('data-hover-desc', descLayout);
      elDeckLayoutModeBtn.title = titleLayout;
      elDeckLayoutModeBtn.setAttribute('aria-label', titleLayout);
      elDeckLayoutModeBtn.setAttribute('aria-pressed', String(isSym));
      elDeckLayoutModeBtn.classList.toggle('is-active', isSym);
      if (hoveredDevMenuBtn === elDeckLayoutModeBtn) updateDevMenuHoverInfo(elDeckLayoutModeBtn);
    }
    if (typeof applyDesktopStickerFanLayout === 'function') {
      applyDesktopStickerFanLayout();
    }
    if (typeof renderProjectDeckBar === 'function') {
      renderProjectDeckBar();
    }
  }

  function syncDockPositionUi() {
    var isLeft = state.dockPosition === 'left';
    document.body.classList.toggle('is-dock-left', isLeft);
    if (elDockPositionBtn) {
      var titleDock = 'Taskleiste umschalten';
      var descDock = isLeft
        ? 'Taskleiste vertikal am linken Rand'
        : 'Taskleiste am unteren Rand';
      elDockPositionBtn.setAttribute('data-hover-title', titleDock);
      elDockPositionBtn.setAttribute('data-hover-desc', descDock);
      elDockPositionBtn.title = titleDock;
      elDockPositionBtn.setAttribute('aria-label', titleDock);
      elDockPositionBtn.setAttribute('aria-pressed', String(isLeft));
      elDockPositionBtn.classList.toggle('is-active', isLeft);
      var bottomSvg = elDockPositionBtn.querySelector('.icon-dock-bottom');
      var leftSvg = elDockPositionBtn.querySelector('.icon-dock-left');
      if (bottomSvg) {
        if (isLeft) bottomSvg.setAttribute('hidden', '');
        else bottomSvg.removeAttribute('hidden');
      }
      if (leftSvg) {
        if (isLeft) leftSvg.removeAttribute('hidden');
        else leftSvg.setAttribute('hidden', '');
      }
      if (hoveredDevMenuBtn === elDockPositionBtn) updateDevMenuHoverInfo(elDockPositionBtn);
    }
    if (typeof updateEffortSliderSvg === 'function') {
      var curEffort = state.filterRarity === 'all' ? 0 : Math.max(0, Math.min(6, Number(state.filterRarity) || 0));
      updateEffortSliderSvg(curEffort, true);
    }
  }

  function syncUiScaleUi() {
    var raw = Number(state.uiScale) || 100;
    var pct = Math.max(80, Math.min(120, Math.round(raw / 10) * 10));
    state.uiScale = pct;
    document.documentElement.style.setProperty('--ui-chrome-scale', String(pct / 100));
    if (elUiScaleBtn) {
      var titleScale = 'Interface Größe';
      var descScale = 'Header & Taskleiste: ' + pct + ' %';
      elUiScaleBtn.textContent = pct + '%';
      elUiScaleBtn.setAttribute('data-hover-title', titleScale);
      elUiScaleBtn.setAttribute('data-hover-desc', descScale);
      elUiScaleBtn.title = titleScale;
      elUiScaleBtn.setAttribute('aria-label', titleScale);
      elUiScaleBtn.setAttribute('aria-pressed', String(pct !== 100));
      elUiScaleBtn.classList.toggle('is-active', pct !== 100);
      if (hoveredDevMenuBtn === elUiScaleBtn) updateDevMenuHoverInfo(elUiScaleBtn);
    }
  }

  // Mechanische Tastensounds (8 geslicete Keycap-Klick-Samples mit Pool & Settings-Toggle)
  var soundEnabled = true;
  try {
    var storedSoundPref = localStorage.getItem(SOUND_ENABLED_KEY);
    if (storedSoundPref === '0' || storedSoundPref === 'false') {
      soundEnabled = false;
    }
  } catch (e) {}

  var KEYCAP_SOUND_FILES = [
    'assets/sfx/key-1.wav',
    'assets/sfx/key-2.wav',
    'assets/sfx/key-3.wav',
    'assets/sfx/key-4.wav',
    'assets/sfx/key-5.wav',
    'assets/sfx/key-6.wav',
    'assets/sfx/key-7.wav',
    'assets/sfx/key-8.wav'
  ];
  var keycapSoundPool = [];
  var lastKeycapSoundIdx = -1;
  var BUTTON_CLICK_SOUND_FILE = 'assets/sfx/btn-click.wav';
  var buttonClickPool = [];
  var buttonClickCursor = 0;

  function ensureButtonClickPool() {
    if (buttonClickPool.length || typeof Audio === 'undefined') return;
    for (var b = 0; b < 3; b++) {
      try {
        var a = new Audio(BUTTON_CLICK_SOUND_FILE);
        a.preload = 'auto';
        a.volume = 0.55;
        buttonClickPool.push(a);
      } catch (err) {}
    }
  }

  function playButtonClickSound() {
    if (!soundEnabled) return;
    ensureButtonClickPool();
    if (!buttonClickPool.length) return;
    var audio = buttonClickPool[buttonClickCursor];
    buttonClickCursor = (buttonClickCursor + 1) % buttonClickPool.length;
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.playbackRate = 0.98 + Math.random() * 0.04;
      var p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (err) {}
  }

  function ensureKeycapSoundPool() {
    if (keycapSoundPool.length || typeof Audio === 'undefined') return;
    KEYCAP_SOUND_FILES.forEach(function (src) {
      var pair = [];
      for (var k = 0; k < 2; k++) {
        try {
          var a = new Audio(src);
          a.preload = 'auto';
          a.volume = 0.55;
          pair.push(a);
        } catch (err) {}
      }
      if (pair.length) keycapSoundPool.push({ pair: pair, cursor: 0 });
    });
  }

  function playKeycapClickSound() {
    if (!soundEnabled) return;
    ensureKeycapSoundPool();
  ensureButtonClickPool();
    if (!keycapSoundPool.length) return;
    var idx = Math.floor(Math.random() * keycapSoundPool.length);
    if (keycapSoundPool.length > 1 && idx === lastKeycapSoundIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (keycapSoundPool.length - 1))) % keycapSoundPool.length;
    }
    lastKeycapSoundIdx = idx;
    var bucket = keycapSoundPool[idx];
    var audio = bucket.pair[bucket.cursor];
    bucket.cursor = (bucket.cursor + 1) % bucket.pair.length;
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.playbackRate = 0.97 + Math.random() * 0.06;
      var p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (err) {}
  }

  function syncSoundToggleUi() {
    if (!elSoundToggleBtn) return;
    var isMuted = !soundEnabled;
    var titleText = 'Sounds';
    var descText = isMuted
      ? 'Sounds stummgeschaltet'
      : 'Klick- & Tipp-Sounds aktiv';
    elSoundToggleBtn.classList.toggle('is-active', isMuted);
    elSoundToggleBtn.setAttribute('aria-pressed', String(isMuted));
    elSoundToggleBtn.setAttribute('data-hover-title', titleText);
    elSoundToggleBtn.setAttribute('data-hover-desc', descText);
    elSoundToggleBtn.title = titleText;
    elSoundToggleBtn.setAttribute('aria-label', titleText);
    var onSvg = elSoundToggleBtn.querySelector('.icon-sound-on');
    var offSvg = elSoundToggleBtn.querySelector('.icon-sound-off');
    if (onSvg) {
      if (isMuted) onSvg.setAttribute('hidden', '');
      else onSvg.removeAttribute('hidden');
    }
    if (offSvg) {
      if (isMuted) offSvg.removeAttribute('hidden');
      else offSvg.setAttribute('hidden', '');
    }
    if (hoveredDevMenuBtn === elSoundToggleBtn) updateDevMenuHoverInfo(elSoundToggleBtn);
  }

  if (elSoundToggleBtn) {
    elSoundToggleBtn.addEventListener('click', function () {
      soundEnabled = !soundEnabled;
      try {
        localStorage.setItem(SOUND_ENABLED_KEY, soundEnabled ? '1' : '0');
      } catch (e) {}
      syncSoundToggleUi();
      if (soundEnabled) playButtonClickSound();
    });
  }

  document.addEventListener('pointerdown', function (e) {
    if (!soundEnabled || !e.target || !e.target.closest) return;
    var trigger = e.target.closest('button, [role="button"], .sort-dropdown-option, .archive-month-option');
    if (!trigger) return;
    if (trigger.disabled || trigger.getAttribute('aria-disabled') === 'true') return;
    if (trigger.id === 'btn-sound-toggle') return;
    if (trigger.classList.contains('deckbox-card') || trigger.classList.contains('archive-leather-strap')) return;
    playButtonClickSound();
  }, true);

  var IGNORED_TYPING_KEYS = {
    Shift: true, Control: true, Alt: true, AltGraph: true, Meta: true,
    CapsLock: true, Tab: true, Escape: true, Dead: true,
    ArrowUp: true, ArrowDown: true, ArrowLeft: true, ArrowRight: true,
    Home: true, End: true, PageUp: true, PageDown: true
  };
  var TEXT_INPUT_TYPES = {
    '': true, text: true, search: true, email: true, password: true, url: true, tel: true, number: true
  };

  document.addEventListener('keydown', function (e) {
    if (!soundEnabled || !e.target) return;
    if (e.ctrlKey || e.metaKey || e.altKey || IGNORED_TYPING_KEYS[e.key]) return;
    var t = e.target;
    var isTextField = false;
    if (t.isContentEditable) {
      isTextField = true;
    } else if (t.tagName === 'TEXTAREA') {
      isTextField = !t.readOnly && !t.disabled;
    } else if (t.tagName === 'INPUT') {
      var inputType = (t.type || '').toLowerCase();
      isTextField = !t.readOnly && !t.disabled && !!TEXT_INPUT_TYPES[inputType];
    }
    if (!isTextField) return;
    playKeycapClickSound();
  }, true);

  ensureKeycapSoundPool();
  ensureButtonClickPool();

  function openItemsModal() {
    if (state.account && (state.account.packsAvailable || 0) > 0 && (state.account.inventory || []).length === 0) {
      state.bagPocket = 'boosters';
    }
    renderItemsModal();
    elItemsModal.classList.add('is-open');
    elItemsModal.setAttribute('aria-hidden', 'false');
    syncBagButtonUi();
  }

  function closeItemsModal() {
    elItemTargetPicker.hidden = true;
    state.pendingTargetItemId = null;
    elItemsModal.classList.remove('is-open');
    elItemsModal.setAttribute('aria-hidden', 'true');
    syncBagButtonUi();
  }

  // Booster-Pack Aufreiß-Steuerung
  function openBoosterModal() {
    if (!state.account || (state.account.packsAvailable || 0) <= 0) {
      showToast('Gerade keine Booster-Packs verfügbar!', false);
      return;
    }
    state.boosterCards = [];
    state.boosterRevealedCount = 0;
    state.boosterOpening = false;
    elBoosterPackWrap.hidden = false;
    elBoosterPackBtn.classList.remove('is-tearing');
    elBoosterFlash.classList.remove('is-active');
    elBoosterRevealArea.hidden = true;
    elRevealAllBtn.hidden = false;
    elBoosterDoneBtn.hidden = true;
    elBoosterModal.hidden = false;
  }

  function closeBoosterModal() {
    elBoosterModal.hidden = true;
    state.boosterOpening = false;
    renderGrid();
    if (isBagOpen()) {
      if (state.boosterCards.length > 0) state.bagPocket = 'items';
      renderItemsModal();
    }
  }

  function renderBoosterRevealCards(cards) {
    elBoosterCardsGrid.innerHTML = cards.map(function (entry, idx) {
      if (entry.kind === 'energy') {
        return (
          '<div class="booster-flip-card" data-pull-idx="' + idx + '">' +
            '<div class="booster-flip-inner">' +
              '<div class="booster-card-back">' +
                '<div class="booster-back-orb"></div>' +
                '<span>Antippen</span>' +
              '</div>' +
              '<div class="booster-card-front">' +
                buildWaterEnergyCardMarkup() +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      var meta = Progression.ITEM_CATALOG[entry.type];
      if (!meta) return '';
      return (
        '<div class="booster-flip-card" data-pull-idx="' + idx + '">' +
          '<div class="booster-flip-inner">' +
            '<div class="booster-card-back">' +
              '<div class="booster-back-orb"></div>' +
              '<span>Antippen</span>' +
            '</div>' +
            '<div class="booster-card-front">' +
              '<article class="item-tcg-card" style="--item-accent:' + meta.accent + '">' +
                '<div class="item-tcg-inner">' +
                  '<div class="item-tcg-top">' +
                    '<div class="item-top-banner">' + escapeHtml(meta.name) + '</div>' +
                    '<span class="item-type-pill">ITEM</span>' +
                  '</div>' +
                  '<div class="item-orb-stage">' + meta.icon + '</div>' +
                  '<p class="item-tcg-desc">' + escapeHtml(meta.desc) + '</p>' +
                '</div>' +
              '</article>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    elBoosterCardsGrid.querySelectorAll('.booster-card-front .poke-card').forEach(function (cardEl) {
      attachSimeySpring(cardEl, 4.5);
    });

    function flipPullCard(cardEl) {
      if (!cardEl || cardEl.classList.contains('is-flipped')) return;
      cardEl.classList.add('is-flipped');
      state.boosterRevealedCount += 1;
      burstSparkles(cardEl);
      if (state.boosterRevealedCount >= cards.length) {
        elRevealAllBtn.hidden = true;
        elBoosterDoneBtn.hidden = false;
      }
    }

    elBoosterCardsGrid.querySelectorAll('.booster-flip-card').forEach(function (cardEl) {
      cardEl.addEventListener('click', function () {
        flipPullCard(cardEl);
      });
    });

    elRevealAllBtn.onclick = function () {
      var unflipped = elBoosterCardsGrid.querySelectorAll('.booster-flip-card:not(.is-flipped)');
      unflipped.forEach(function (cardEl, i) {
        setTimeout(function () { flipPullCard(cardEl); }, i * 110);
      });
    };
  }

  if (elBoosterPackBtn) {
    elBoosterPackBtn.addEventListener('click', function () {
      if (state.boosterOpening || !state.account || (state.account.packsAvailable || 0) <= 0) return;
      state.boosterOpening = true;
      var pulled = Progression.openBoosterPack(state.account);
      state.boosterCards = pulled;
      updateHeaderStats();

      elBoosterPackBtn.classList.add('is-tearing');
      elBoosterFlash.classList.remove('is-active');
      void elBoosterFlash.offsetWidth;
      elBoosterFlash.classList.add('is-active');
      burstSparkles(elBoosterPackBtn);

      setTimeout(function () {
        elBoosterPackWrap.hidden = true;
        renderBoosterRevealCards(pulled);
        elBoosterRevealArea.hidden = false;
        showToast('🎁 Booster geöffnet! Tippe auf die 3 Item-Karten.', true);
      }, 420);
    });
  }

  if (elBoosterBackdrop) elBoosterBackdrop.addEventListener('click', closeBoosterModal);
  if (elBoosterClose) elBoosterClose.addEventListener('click', closeBoosterModal);
  if (elBoosterDoneBtn) elBoosterDoneBtn.addEventListener('click', closeBoosterModal);

  var forgeLeaveTimer = null;
  var lastAutoDeckFolder = '';

  function populateDeckSelects() {
    var activeDecks = getActiveDecks();
    var html = '<option value="">Kein Deck</option>' + activeDecks.map(function (d) {
      return '<option value="' + escapeHtml(d.id) + '">' + escapeHtml(d.name) + '</option>';
    }).join('');
    if (elForgeDeckSelect) {
      var prevF = elForgeDeckSelect.value;
      var hadOptionsF = elForgeDeckSelect.options.length > 0;
      elForgeDeckSelect.innerHTML = html;
      elForgeDeckSelect.value = (hadOptionsF && prevF === '') ? '' : (getActiveDeckById(prevF) ? prevF : getDefaultDeckId());
    }
    if (elModalDeckSelect) {
      var prevM = elModalDeckSelect.value;
      var hadOptionsM = elModalDeckSelect.options.length > 0;
      elModalDeckSelect.innerHTML = html;
      elModalDeckSelect.value = (hadOptionsM && prevM === '') ? '' : (getActiveDeckById(prevM) ? prevM : getDefaultDeckId());
    }
  }

  function buildDeckArtMarkup(deck) {
    if (!deck || !deck.imageData) {
      return '<img class="deckbox-default-logo" src="assets/logo-white.png" alt="" aria-hidden="true" />';
    }
    var fitCls = deck.imageFit === 'contain' ? ' fit-contain' : '';
    var z = typeof deck.imageZoom === 'number' ? deck.imageZoom : 1;
    var x = typeof deck.imageOffsetX === 'number' ? deck.imageOffsetX : 0;
    var y = typeof deck.imageOffsetY === 'number' ? deck.imageOffsetY : 0;
    var vars = '--deck-zoom:' + z + ';--deck-x:' + x + '%;--deck-y:' + y + '%;';
    return (
      '<span class="deckbox-art-mask" aria-hidden="true">' +
        '<img class="deckbox-art-img' + fitCls + '" style="' + vars + '" src="' + escapeHtml(deck.imageData) + '" alt="" aria-hidden="true" />' +
      '</span>' +
      '<span class="deckbox-color-overlay" aria-hidden="true"></span>'
    );
  }

  function updateSkbRangeFill(slider) {
    if (!slider) return;
    var min = parseFloat(slider.min);
    var max = parseFloat(slider.max);
    var val = parseFloat(slider.value);
    var pct = (max > min) ? ((val - min) / (max - min)) * 100 : 0;
    slider.style.setProperty('--pct', pct.toFixed(1) + '%');
  }

  function setDeckCropDrawerOpen(open) {
    var next = !!open;
    if (elDeckModalStage) elDeckModalStage.classList.toggle('is-crop-open', next);
    if (elDeckCropToggleBtn) {
      elDeckCropToggleBtn.classList.toggle('is-active', next);
      elDeckCropToggleBtn.setAttribute('aria-expanded', String(next));
    }
    if (elDeckCropDrawer) {
      elDeckCropDrawer.setAttribute('aria-hidden', String(!next));
    }
  }

  function syncDeckCropUi() {
    var hasImg = !!state.pendingDeckImageData;
    if (elDeckCropControls) elDeckCropControls.classList.toggle('is-disabled', !hasImg);
    if (elDeckCropEmptyHint) elDeckCropEmptyHint.hidden = hasImg;
    if (elDeckClearImgDrawerBtn) elDeckClearImgDrawerBtn.hidden = !hasImg;
    if (elDeckZoomSlider) elDeckZoomSlider.disabled = !hasImg;
    if (elDeckPanXSlider) elDeckPanXSlider.disabled = !hasImg;
    if (elDeckPanYSlider) elDeckPanYSlider.disabled = !hasImg;
    if (elDeckCropResetBtn) elDeckCropResetBtn.disabled = !hasImg;
    if (elDeckFitBtn) {
      elDeckFitBtn.disabled = !hasImg;
      elDeckFitBtn.textContent = state.pendingDeckImageFit === 'contain' ? '⤢ Ganzes Motiv' : '⤢ Füllen';
    }
    var z = state.pendingDeckImageZoom || 1;
    var x = state.pendingDeckImageOffsetX || 0;
    var y = state.pendingDeckImageOffsetY || 0;
    if (elDeckZoomSlider) {
      elDeckZoomSlider.value = String(z);
      updateSkbRangeFill(elDeckZoomSlider);
    }
    if (elDeckZoomVal) elDeckZoomVal.textContent = z.toFixed(2).replace(/0$/, '') + 'x';
    if (elDeckPanXSlider) {
      elDeckPanXSlider.value = String(x);
      updateSkbRangeFill(elDeckPanXSlider);
    }
    if (elDeckPanXVal) elDeckPanXVal.textContent = x + '%';
    if (elDeckPanYSlider) {
      elDeckPanYSlider.value = String(y);
      updateSkbRangeFill(elDeckPanYSlider);
    }
    if (elDeckPanYVal) elDeckPanYVal.textContent = y + '%';
    if (elDeckLivePreview) {
      var artImg = elDeckLivePreview.querySelector('.deckbox-art-img');
      if (artImg) {
        artImg.style.setProperty('--deck-zoom', String(z));
        artImg.style.setProperty('--deck-x', x + '%');
        artImg.style.setProperty('--deck-y', y + '%');
      }
    }
  }

  function syncDeckColorSwatches(color) {
    if (!elDeckColorPicker) return;
    var target = (color || '#CD1719').toLowerCase();
    elDeckColorPicker.querySelectorAll('.deck-color-swatch').forEach(function (sw) {
      var swColor = (sw.getAttribute('data-color') || '').toLowerCase();
      sw.classList.toggle('is-active', swColor === target);
    });
  }

  function syncDeckImagePreviewUi() {
    var hasImg = !!state.pendingDeckImageData;
    if (elDeckPreviewChip) elDeckPreviewChip.hidden = !hasImg;
    if (elDeckPreviewThumb) elDeckPreviewThumb.src = state.pendingDeckImageData || '';
    if (elDeckPickImgBtn) {
      var sp = elDeckPickImgBtn.querySelector('.deck-bar-img-label') || elDeckPickImgBtn.querySelector('span');
      if (sp) sp.textContent = hasImg ? 'Ändern' : 'Bild';
    }
    if (!hasImg && elDeckImgInput) elDeckImgInput.value = '';
  }

  function renderDeckLivePreview() {
    if (!elDeckLivePreview) return;
    var name = (elDeckNameInput && elDeckNameInput.value.trim()) || 'Neues Deck';
    var color = state.newDeckColor || '#CD1719';
    var countText = '0';
    if (state.editingDeckId) {
      var deckTasks = state.tasks.filter(function (t) { return t.deckId === state.editingDeckId; });
      countText = String(deckTasks.length);
    }
    var draftDeck = {
      imageData: state.pendingDeckImageData,
      imageFit: state.pendingDeckImageFit || 'cover',
      imageZoom: state.pendingDeckImageZoom,
      imageOffsetX: state.pendingDeckImageOffsetX,
      imageOffsetY: state.pendingDeckImageOffsetY
    };
    elDeckLivePreview.innerHTML =
      '<div class="deckbox-card" style="--deck-color:' + escapeHtml(color) + '">' +
        '<span class="deckbox-tab" aria-hidden="true"></span>' +
        '<span class="deckbox-body">' +
          '<span class="deckbox-count">' + countText + '</span>' +
          buildDeckArtMarkup(draftDeck) +
        '</span>' +
        '<span class="deckbox-label-wrap"><span class="deckbox-name">' + escapeHtml(name) + '</span></span>' +
      '</div>';
    syncDeckArtAspects(elDeckLivePreview);
    var previewBox = elDeckLivePreview.querySelector('.deckbox-card');
    if (previewBox) attachSimeySpring(previewBox, 4.5);
  }

  function syncDeckArtAspects(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.deckbox-art-img').forEach(function (img) {
      function applyAspect() {
        if (!img.naturalWidth || !img.naturalHeight) return;
        var box = img.closest('.deckbox-body');
        var boxW = box ? box.clientWidth : 148;
        var boxH = box ? box.clientHeight : 184;
        var boxRatio = (boxW > 0 && boxH > 0) ? (boxW / boxH) : 0.81;
        var imgRatio = img.naturalWidth / img.naturalHeight;
        img.classList.toggle('is-wide', imgRatio >= boxRatio);
        img.classList.toggle('is-tall', imgRatio < boxRatio);
      }
      if (img.complete && img.naturalWidth) {
        applyAspect();
      } else {
        img.addEventListener('load', applyAspect, { once: true });
      }
    });
  }

  function setPendingDeckImage(dataUrl) {
    state.pendingDeckImageData = dataUrl || null;
    state.pendingDeckImageFit = 'cover';
    state.pendingDeckImageZoom = 1;
    state.pendingDeckImageOffsetX = 0;
    state.pendingDeckImageOffsetY = 0;
    syncDeckImagePreviewUi();
    renderDeckLivePreview();
    syncDeckCropUi();
  }

  function buildDeckFanMarkup(tasks) {
    var sourceTasks = tasks || [];
    var openFirst = sourceTasks.filter(function (t) {
      return t.status === 'open' && state.stagedDiscardIds.indexOf(t.id) === -1;
    });
    var pool = openFirst.length ? sortVisibleTasks(openFirst) : sortVisibleTasks(sourceTasks);
    var preview = pool.slice(0, 3);
    var boxOpenHtml =
      '<span class="deckbox-lid" aria-hidden="true"><span class="deckbox-lid-tuck"></span></span>' +
      '<span class="deckbox-flap deckbox-flap-left" aria-hidden="true"></span>' +
      '<span class="deckbox-flap deckbox-flap-right" aria-hidden="true"></span>';
    if (!preview.length) {
      var flySvg =
        '<svg width="22" height="20" viewBox="0 0 24 22" fill="none">' +
          '<path d="M 10.5 7.5 L 8.2 4.2 M 13.5 7.5 L 15.8 4.2" stroke="#1c1917" stroke-width="1.35" stroke-linecap="round"/>' +
          '<g class="fly-wing-l"><ellipse cx="8.5" cy="9" rx="5.6" ry="3.3" transform="rotate(-28 8.5 9)" fill="#f8fafc" stroke="#1c1917" stroke-width="1.35"/></g>' +
          '<g class="fly-wing-r"><ellipse cx="15.5" cy="9" rx="5.6" ry="3.3" transform="rotate(28 15.5 9)" fill="#f8fafc" stroke="#1c1917" stroke-width="1.35"/></g>' +
          '<ellipse cx="12" cy="14" rx="4.1" ry="5" fill="#292524" stroke="#1c1917" stroke-width="1.35"/>' +
          '<circle cx="12" cy="9" r="2.6" fill="#1c1917"/>' +
          '<circle cx="10.7" cy="8.7" r="1.1" fill="#ffffff"/>' +
          '<circle cx="13.3" cy="8.7" r="1.1" fill="#ffffff"/>' +
          '<circle cx="10.9" cy="8.6" r="0.5" fill="#0f172a"/>' +
          '<circle cx="13.5" cy="8.6" r="0.5" fill="#0f172a"/>' +
        '</svg>';
      return boxOpenHtml +
        '<span class="deckbox-empty-fly-wrap" aria-hidden="true">' +
          '<svg class="deckbox-fly-trail" viewBox="0 0 116 84" fill="none">' +
            '<path class="fly-trail-1" d="M 54 74 C 46 54, 72 44, 68 28 C 66 18, 86 12, 108 8" pathLength="100"/>' +
            '<path class="fly-trail-2" d="M 62 74 C 68 56, 44 46, 46 32 C 48 22, 28 16, 8 12" pathLength="100"/>' +
          '</svg>' +
          '<span class="deckbox-empty-fly fly-1">' + flySvg + '</span>' +
          '<span class="deckbox-empty-fly fly-2">' + flySvg + '</span>' +
        '</span>';
    }

    var cardsHtml = preview.map(function (t) {
      // Decorative mini-card inside <button class="deckbox-card">: avoid nested <button> tags
      var staticCardHtml = buildCardMarkup(t)
        .replace(/<button\b/g, '<span')
        .replace(/<\/button>/g, '</span>');
      return (
        '<span class="deckbox-fan-card">' +
          '<span class="deckbox-fan-card-scale">' +
            staticCardHtml +
          '</span>' +
        '</span>'
      );
    }).join('');

    return boxOpenHtml + '<span class="deckbox-fan fan-count-' + preview.length + '" aria-hidden="true">' + cardsHtml + '</span>';
  }

  function buildDeckStickersMarkup(deck) {
    var list = (deck && Array.isArray(deck.stickers)) ? deck.stickers : [];
    if (!list.length) return '';
    var itemsHtml = list.map(function (st) {
      var meta = getDeckStickerMeta(st.stickerId);
      if (!meta) return '';
      var isNew = justLandedStickerUid && st.uid === justLandedStickerUid;
      var rot = typeof st.rot === 'number' ? st.rot : 0;
      var x = typeof st.x === 'number' ? st.x : 50;
      var y = typeof st.y === 'number' ? st.y : 50;
      return (
        '<span class="deckbox-placed-sticker' + (isNew ? ' is-just-landed' : '') + '"' +
          ' data-deck-id="' + escapeHtml(deck.id) + '"' +
          ' data-sticker-uid="' + escapeHtml(st.uid) + '"' +
          ' data-sticker-id="' + escapeHtml(st.stickerId) + '"' +
          ' style="left:' + x + '%;top:' + y + '%;--s-rot:' + rot + 'deg;width:' + meta.deckW + 'px">' +
          '<img src="' + meta.src + '" alt="' + escapeHtml(meta.label) + '" draggable="false" />' +
        '</span>'
      );
    }).join('');
    return itemsHtml ? '<span class="deckbox-stickers-layer">' + itemsHtml + '</span>' : '';
  }

  function spawnStickerBurst(clientX, clientY, isPeelOff) {
    var host = document.createElement('div');
    host.className = 'sticker-burst' + (isPeelOff ? ' is-peel' : '');
    host.style.left = clientX + 'px';
    host.style.top = clientY + 'px';
    var count = isPeelOff ? 5 : 7;
    for (var i = 0; i < count; i++) {
      var spark = document.createElement('span');
      spark.className = 'sticker-burst-spark';
      var angle = (Math.PI * 2 * i) / count + (Math.random() * 0.35 - 0.17);
      var dist = (isPeelOff ? 22 : 34) + Math.random() * 14;
      spark.style.setProperty('--bx', Math.round(Math.cos(angle) * dist) + 'px');
      spark.style.setProperty('--by', Math.round(Math.sin(angle) * dist) + 'px');
      host.appendChild(spark);
    }
    document.body.appendChild(host);
    setTimeout(function () {
      if (host.parentNode) host.parentNode.removeChild(host);
    }, 460);
  }

  function startStickerDrag(downEvt, opts) {
    if (!downEvt || downEvt.button !== 0) return;
    var meta = getDeckStickerMeta(opts.stickerId);
    if (!meta) return;
    downEvt.preventDefault();

    var startX = downEvt.clientX;
    var startY = downEvt.clientY;
    var lastX = startX;
    var lastY = startY;
    var isFromDeck = !!(opts.sourceDeckId && opts.uid);
    var isTouchDrag = !!opts.isTouchDrag;
    var started = !isFromDeck || isTouchDrag;
    var ended = false;
    var ghost = null;
    var currentTargetBox = null;
    var sourceEl = opts.sourceEl || null;
    if (isTouchDrag) {
      isMobileStickerDragging = true;
    }

    function beginDrag(clientX, clientY) {
      started = true;
      hideDeckStickerInfo();
      document.body.classList.add('is-dragging-sticker');
      if (sourceEl) sourceEl.classList.add('is-dragging-source');
      ghost = document.createElement('div');
      ghost.className = 'sticker-drag-ghost';
      ghost.style.width = meta.deckW + 'px';
      ghost.style.left = clientX + 'px';
      ghost.style.top = clientY + 'px';
      ghost.innerHTML = '<img src="' + meta.src + '" alt="" draggable="false" />';
      document.body.appendChild(ghost);
    }

    function updateHitTarget(clientX, clientY) {
      var nextTarget = null;
      if (elProjectDeckList) {
        var boxes = elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]:not([data-deck-id="all"])');
        for (var i = 0; i < boxes.length; i++) {
          var box = boxes[i];
          if (opts.activeDeckOnly && state.activeDeckId && state.activeDeckId !== 'all') {
            if (box.getAttribute('data-deck-id') !== state.activeDeckId) continue;
          }
          var body = box.querySelector('.deckbox-body');
          if (!body) continue;
          var r = body.getBoundingClientRect();
          if (clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= r.top - 8 && clientY <= r.bottom + 8) {
            nextTarget = box;
            break;
          }
        }
      }
      if (currentTargetBox && currentTargetBox !== nextTarget) {
        currentTargetBox.classList.remove('is-sticker-target');
      }
      if (nextTarget) {
        nextTarget.classList.add('is-sticker-target');
      }
      currentTargetBox = nextTarget;
    }

    if (started) beginDrag(startX, startY);

    function onMove(moveEvt) {
      var cx = moveEvt.clientX;
      var cy = moveEvt.clientY;
      if (!started) {
        if (Math.hypot(cx - startX, cy - startY) < 4) return;
        beginDrag(cx, cy);
      }
      var dx = cx - lastX;
      lastX = cx;
      lastY = cy;
      var tilt = Math.max(-22, Math.min(22, dx * 1.4));
      if (ghost) {
        ghost.style.left = cx + 'px';
        ghost.style.top = cy + 'px';
        ghost.style.setProperty('--drag-tilt', tilt.toFixed(1) + 'deg');
      }
      updateHitTarget(cx, cy);
    }

    function onTouchMove(ev) {
      if (ev.touches && ev.touches[0]) {
        onMove(ev.touches[0]);
      }
    }

    function onTouchEnd(ev) {
      var pt = (ev.changedTouches && ev.changedTouches[0]) || { clientX: lastX, clientY: lastY };
      finishDrag(true, pt);
    }

    function onTouchCancel() {
      finishDrag(false, null);
    }

    function cleanupListeners() {
      isMobileStickerDragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (isTouchDrag) {
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('touchcancel', onTouchCancel);
      }
    }

    function finishDrag(commit, upEvt) {
      if (ended) return;
      ended = true;
      cleanupListeners();
      document.body.classList.remove('is-dragging-sticker');
      if (sourceEl) sourceEl.classList.remove('is-dragging-source');
      if (currentTargetBox) currentTargetBox.classList.remove('is-sticker-target');
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (!started) return;

      suppressNextDeckClick = true;
      setTimeout(function () { suppressNextDeckClick = false; }, 90);

      if (!commit || !upEvt) return;
      var cx = upEvt.clientX;
      var cy = upEvt.clientY;
      updateHitTarget(cx, cy);
      var dropBox = currentTargetBox;
      if (currentTargetBox) currentTargetBox.classList.remove('is-sticker-target');

      if (dropBox) {
        var targetDeckId = dropBox.getAttribute('data-deck-id');
        var targetDeck = getDeckById(targetDeckId);
        var bodyEl = dropBox.querySelector('.deckbox-body');
        if (targetDeck && bodyEl) {
          var rect = bodyEl.getBoundingClientRect();
          var relX = Math.max(0, Math.min(100, ((cx - rect.left) / Math.max(1, rect.width)) * 100));
          var relY = Math.max(0, Math.min(100, ((cy - rect.top) / Math.max(1, rect.height)) * 100));
          var uid = isFromDeck ? opts.uid : ('st-' + Date.now() + '-' + Math.floor(Math.random() * 10000));
          var rot = isFromDeck && typeof opts.rot === 'number'
            ? opts.rot
            : Math.round((Math.random() * 22 - 11) * 10) / 10;

          if (isFromDeck) {
            var srcDeck = getDeckById(opts.sourceDeckId);
            if (srcDeck && Array.isArray(srcDeck.stickers)) {
              srcDeck.stickers = srcDeck.stickers.filter(function (s) { return s.uid !== opts.uid; });
            }
          }
          if (!Array.isArray(targetDeck.stickers)) targetDeck.stickers = [];
          targetDeck.stickers.push({
            uid: uid,
            stickerId: opts.stickerId,
            x: Math.round(relX * 10) / 10,
            y: Math.round(relY * 10) / 10,
            rot: rot
          });
          justLandedStickerUid = uid;
          saveDecks();
          renderProjectDeckBar();
          var updatedBox = elProjectDeckList && elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + targetDeckId + '"]');
          if (updatedBox) {
            updatedBox.classList.remove('is-drop-pulse');
            void updatedBox.offsetWidth;
            updatedBox.classList.add('is-drop-pulse');
          }
          spawnStickerBurst(cx, cy, false);
        }
      } else if (isFromDeck) {
        var oldDeck = getDeckById(opts.sourceDeckId);
        if (oldDeck && Array.isArray(oldDeck.stickers)) {
          oldDeck.stickers = oldDeck.stickers.filter(function (s) { return s.uid !== opts.uid; });
          saveDecks();
          renderProjectDeckBar();
          spawnStickerBurst(cx, cy, true);
        }
      }
    }

    function onUp(e) { finishDrag(true, e); }
    function onCancel() {
      if (isTouchDrag) return;
      finishDrag(false, null);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    if (isTouchDrag) {
      window.addEventListener('touchmove', onTouchMove, { passive: true });
      window.addEventListener('touchend', onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    }
  }

  var MOBILE_STICKER_LOOP_COPIES = 5;
  var mobileStickerScrollRaf = null;
  var mobileStickerSettleTimer = null;
  var isRecenteringStickerStrip = false;

  function selectMobileSticker(stickerId) {
    var meta = getDeckStickerMeta(stickerId) || DECK_STICKERS[0];
    if (!meta) return;
    mobileSelectedStickerId = meta.id;
    if (elMobileStickerTrayTitle) elMobileStickerTrayTitle.textContent = meta.label;
    if (elMobileStickerTrayDesc) elMobileStickerTrayDesc.textContent = meta.desc || '';
  }

  function getMobileStickerMetrics() {
    if (!elMobileStickerStrip) return null;
    var cards = elMobileStickerStrip.querySelectorAll('.mobile-sticker-strip-item');
    var n = DECK_STICKERS.length;
    if (!cards.length || !n) return null;
    var stepPx = cards.length > 1 ? Math.max(1, cards[1].offsetLeft - cards[0].offsetLeft) : 84;
    var cyclePx = cards.length > n ? Math.max(stepPx * n, cards[n].offsetLeft - cards[0].offsetLeft) : stepPx * n;
    var homeIdx = Math.min(cards.length - 1, 2 * n);
    var homeBtn = cards[homeIdx];
    var homeStart = homeBtn ? (homeBtn.offsetLeft + homeBtn.offsetWidth * 0.5 - elMobileStickerStrip.clientWidth * 0.5) : 0;
    return {
      cards: cards,
      n: n,
      stepPx: stepPx,
      cyclePx: cyclePx,
      homeStart: homeStart,
      homeEnd: homeStart + cyclePx
    };
  }

  function syncMobileStickerCoverflow() {
    if (!elMobileStickerStrip || elMobileStickerStrip.clientWidth <= 0) return;
    var metrics = getMobileStickerMetrics();
    if (!metrics) return;
    var sl = elMobileStickerStrip.scrollLeft;
    var viewportCenter = sl + elMobileStickerStrip.clientWidth * 0.5;
    var closestBtn = null;
    var minDist = Infinity;

    metrics.cards.forEach(function (btn) {
      var itemCenter = btn.offsetLeft + btn.offsetWidth * 0.5;
      var dist = Math.abs(itemCenter - viewportCenter) / metrics.stepPx;
      var tFocus = Math.max(0, Math.min(1, 1 - dist));
      var focus = tFocus * tFocus * (3 - 2 * tFocus);
      var tOuter = Math.max(0, Math.min(1, dist - 1));
      var outer = tOuter * tOuter * (3 - 2 * tOuter);
      btn.style.setProperty('--sticker-focus', focus.toFixed(3));
      btn.style.setProperty('--sticker-outer', outer.toFixed(3));
      if (dist < minDist) {
        minDist = dist;
        closestBtn = btn;
      }
    });

    metrics.cards.forEach(function (btn) {
      btn.classList.toggle('is-selected', btn === closestBtn);
    });

    if (closestBtn) {
      var closestId = closestBtn.getAttribute('data-sticker-id');
      if (closestId && closestId !== mobileSelectedStickerId) {
        selectMobileSticker(closestId);
      }
    }
  }

  function normalizeMobileStickerLoop(forceHome) {
    if (!elMobileStickerStrip || elMobileStickerStrip.clientWidth <= 0) return;
    var metrics = getMobileStickerMetrics();
    if (!metrics || metrics.cyclePx <= 0) return;
    var sl = elMobileStickerStrip.scrollLeft;
    var nextSl = sl;
    if (forceHome) {
      while (nextSl < metrics.homeStart) nextSl += metrics.cyclePx;
      while (nextSl >= metrics.homeEnd) nextSl -= metrics.cyclePx;
    } else {
      if (nextSl < metrics.homeStart - metrics.cyclePx) {
        while (nextSl < metrics.homeStart) nextSl += metrics.cyclePx;
      } else if (nextSl >= metrics.homeEnd + metrics.cyclePx) {
        while (nextSl >= metrics.homeEnd) nextSl -= metrics.cyclePx;
      }
    }
    if (Math.abs(nextSl - sl) > 0.5) {
      isRecenteringStickerStrip = true;
      elMobileStickerStrip.scrollLeft = nextSl;
      syncMobileStickerCoverflow();
      requestAnimationFrame(function () {
        isRecenteringStickerStrip = false;
      });
    }
  }

  function centerMobileStickerStripOn(stickerId, smooth) {
    if (!elMobileStickerStrip || elMobileStickerStrip.clientWidth <= 0) return;
    var targetId = stickerId || mobileSelectedStickerId || (DECK_STICKERS[0] && DECK_STICKERS[0].id);
    var targetBtn = elMobileStickerStrip.querySelector('.mobile-sticker-strip-item[data-copy-index="2"][data-sticker-id="' + targetId + '"]');
    if (!targetBtn) {
      var fallbackCards = elMobileStickerStrip.querySelectorAll('.mobile-sticker-strip-item');
      var fallbackIdx = Math.min(fallbackCards.length - 1, 2 * DECK_STICKERS.length);
      targetBtn = fallbackCards[fallbackIdx] || fallbackCards[0];
    }
    if (!targetBtn) return;
    var targetLeft = targetBtn.offsetLeft + targetBtn.offsetWidth * 0.5 - elMobileStickerStrip.clientWidth * 0.5;
    if (smooth) {
      elMobileStickerStrip.scrollTo({ left: targetLeft, behavior: 'smooth' });
    } else {
      isRecenteringStickerStrip = true;
      elMobileStickerStrip.scrollLeft = targetLeft;
      syncMobileStickerCoverflow();
      requestAnimationFrame(function () {
        isRecenteringStickerStrip = false;
      });
    }
  }

  function setMobileStickerDrawerOpen(open) {
    mobileStickerDrawerOpen = !!open;
    if (elMobileStickerDrawerBtn) {
      elMobileStickerDrawerBtn.classList.toggle('is-open', mobileStickerDrawerOpen);
      elMobileStickerDrawerBtn.setAttribute('aria-expanded', String(mobileStickerDrawerOpen));
    }
    if (elMobileStickerTray) {
      elMobileStickerTray.classList.toggle('is-open', mobileStickerDrawerOpen);
      elMobileStickerTray.setAttribute('aria-hidden', String(!mobileStickerDrawerOpen));
    }
    var stage = elMobileStickerDrawerBtn ? elMobileStickerDrawerBtn.closest('.deck-bar-stage') : null;
    if (stage) stage.classList.toggle('has-mobile-sticker-tray-open', mobileStickerDrawerOpen);
    if (mobileStickerDrawerOpen) {
      selectMobileSticker(mobileSelectedStickerId);
      centerMobileStickerStripOn(mobileSelectedStickerId, false);
      requestAnimationFrame(function () {
        centerMobileStickerStripOn(mobileSelectedStickerId, false);
      });
    }
  }

  function renderMobileStickerStrip() {
    if (!elMobileStickerStrip) return;
    var html = [];
    for (var copy = 0; copy < MOBILE_STICKER_LOOP_COPIES; copy++) {
      for (var i = 0; i < DECK_STICKERS.length; i++) {
        var s = DECK_STICKERS[i];
        html.push(
          '<button type="button" class="mobile-sticker-strip-item" data-sticker-id="' + escapeHtml(s.id) + '" data-copy-index="' + copy + '" role="listitem" aria-label="' + escapeHtml(s.label) + '">' +
            '<img src="' + s.src + '" alt="' + escapeHtml(s.label) + '" draggable="false" />' +
          '</button>'
        );
      }
    }
    elMobileStickerStrip.innerHTML = html.join('');
    elMobileStickerStrip.querySelectorAll('.mobile-sticker-strip-item').forEach(function (btn) {
      var sId = btn.getAttribute('data-sticker-id');
      var holdTimer = null;
      var holdStartX = 0;
      var holdStartY = 0;
      var holdLastX = 0;
      var holdLastY = 0;
      var startedDrag = false;

      function cancelStripHold() {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        window.removeEventListener('pointermove', onStripMove);
        window.removeEventListener('pointerup', cancelStripHold);
        window.removeEventListener('pointercancel', cancelStripHold);
      }

      function onStripMove(mv) {
        holdLastX = mv.clientX;
        holdLastY = mv.clientY;
        if (Math.hypot(mv.clientX - holdStartX, mv.clientY - holdStartY) > 8) {
          cancelStripHold();
        }
      }

      btn.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
      });

      btn.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        startedDrag = false;
        holdStartX = e.clientX;
        holdStartY = e.clientY;
        holdLastX = holdStartX;
        holdLastY = holdStartY;
        window.addEventListener('pointermove', onStripMove);
        window.addEventListener('pointerup', cancelStripHold);
        window.addEventListener('pointercancel', cancelStripHold);
        holdTimer = setTimeout(function () {
          holdTimer = null;
          cancelStripHold();
          startedDrag = true;
          selectMobileSticker(sId);
          if (navigator.vibrate) {
            try { navigator.vibrate(18); } catch (_) {}
          }
          startStickerDrag(
            { button: 0, clientX: holdLastX, clientY: holdLastY, preventDefault: function () {} },
            { stickerId: sId, sourceDeckId: null, uid: null, isTouchDrag: true, activeDeckOnly: true }
          );
        }, 320);
      });

      btn.addEventListener('click', function () {
        if (startedDrag) {
          startedDrag = false;
          return;
        }
        selectMobileSticker(sId);
        if (elMobileStickerStrip && elMobileStickerStrip.clientWidth > 0) {
          var targetLeft = btn.offsetLeft + btn.offsetWidth * 0.5 - elMobileStickerStrip.clientWidth * 0.5;
          elMobileStickerStrip.scrollTo({ left: targetLeft, behavior: 'smooth' });
        }
      });
    });

    centerMobileStickerStripOn(mobileSelectedStickerId, false);
  }

  if (elMobileStickerStrip) {
    elMobileStickerStrip.addEventListener('scroll', function () {
      if (isRecenteringStickerStrip) return;
      if (mobileStickerScrollRaf) cancelAnimationFrame(mobileStickerScrollRaf);
      mobileStickerScrollRaf = requestAnimationFrame(function () {
        mobileStickerScrollRaf = null;
        normalizeMobileStickerLoop(false);
        syncMobileStickerCoverflow();
      });
      if (mobileStickerSettleTimer) clearTimeout(mobileStickerSettleTimer);
      mobileStickerSettleTimer = setTimeout(function () {
        mobileStickerSettleTimer = null;
        normalizeMobileStickerLoop(true);
      }, 140);
    }, { passive: true });

    window.addEventListener('resize', function () {
      if (mobileStickerDrawerOpen) {
        centerMobileStickerStripOn(mobileSelectedStickerId, false);
      }
    }, { passive: true });
  }

  if (elMobileStickerDrawerBtn) {
    elMobileStickerDrawerBtn.addEventListener('click', function () {
      setMobileStickerDrawerOpen(!mobileStickerDrawerOpen);
    });
  }

  window.addEventListener('touchmove', function (ev) {
    if (isMobileStickerDragging) ev.preventDefault();
  }, { passive: false });

  document.addEventListener('selectstart', function (ev) {
    if (!isMobileDeckViewport()) return;
    var t = ev.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
    ev.preventDefault();
  });

  var desktopStickerScrollPos = 0;
  var desktopStickerTargetPos = 0;
  var desktopStickerScrollRaf = null;
  var desktopStickerHovered = false;
  var desktopStickerWheelX = 0;
  var desktopStickerWheelY = 0;
  var desktopStickerListenersBound = false;
  var desktopStickerCueShownThisSession = false;
  var desktopStickerCueTimer = null;

  function hideDesktopStickerScrollCue() {
    if (desktopStickerCueTimer) {
      clearTimeout(desktopStickerCueTimer);
      desktopStickerCueTimer = null;
    }
    if (elDeckStickerPile && elDeckStickerPile.parentElement) {
      elDeckStickerPile.parentElement.classList.remove('is-scroll-cue-visible');
    }
  }

  function applyDesktopStickerFanLayout() {
    if (!elDeckStickerPile) return;
    var items = elDeckStickerPile.querySelectorAll('.deck-sticker-item');
    var n = items.length;
    if (!n) return;
    var isSym = document.body.classList.contains('is-symmetric-deck-bar');
    if (!isSym && !desktopStickerHovered) {
      items.forEach(function (el) {
        el.style.removeProperty('--tx');
        el.style.removeProperty('--ty');
        el.style.removeProperty('--rot');
        el.style.removeProperty('--sc');
        el.style.removeProperty('--op');
        el.style.removeProperty('z-index');
        el.style.removeProperty('pointer-events');
      });
      return;
    }
    var half = n / 2;
    var maxNorm = Math.max(1, half - 0.5);
    items.forEach(function (el, i) {
      var shifted = (((i + 0.5 - desktopStickerScrollPos) % n) + n) % n;
      var u = shifted - half;
      var norm = u / maxNorm;
      var edgeFade = Math.max(0, Math.min(1, (half - Math.abs(u)) / 0.45));
      var op = edgeFade * edgeFade * (3 - 2 * edgeFade);
      var tx, ty, rot, sc;
      if (isSym) {
        if (desktopStickerHovered) {
          var angleRad = u * (26 * Math.PI / 180);
          var radius = 178;
          var hoverFade = Math.max(0, Math.min(1, (2.15 - Math.abs(u)) / 0.6));
          op = hoverFade * hoverFade * (3 - 2 * hoverFade);
          tx = -74 + radius * Math.cos(angleRad);
          ty = -36 + radius * Math.sin(angleRad);
          rot = u * 16;
          sc = 0.99 - 0.04 * (Math.abs(u) / 1.5) - (1 - op) * 0.14;
        } else {
          tx = -11 - 14 * (norm * norm);
          ty = u * 25.6;
          rot = u * 5;
          sc = 0.87 - 0.03 * (norm * norm) - (1 - op) * 0.1;
        }
      } else if (desktopStickerHovered) {
        var hoverFadeStd = Math.max(0, Math.min(1, (2.45 - Math.abs(u)) / 0.55));
        op = hoverFadeStd * hoverFadeStd * (3 - 2 * hoverFadeStd);
        var arch = 1 - Math.min(1, (u * u) / 6.25);
        tx = -195 + u * 74;
        ty = -18 - arch * 34;
        rot = u * 5.5;
        sc = 1.0 - 0.03 * Math.abs(u) - (1 - op) * 0.14;
      } else {
        tx = -46 + norm * 52;
        ty = -14 + (norm * norm) * 32 - Math.cos(norm * Math.PI) * 14;
        rot = norm * 12;
        sc = 0.96 - 0.04 * (norm * norm) - (1 - op) * 0.1;
      }
      el.style.setProperty('--tx', tx.toFixed(1) + 'px');
      el.style.setProperty('--ty', ty.toFixed(1) + 'px');
      el.style.setProperty('--rot', rot.toFixed(1) + 'deg');
      el.style.setProperty('--sc', sc.toFixed(3));
      el.style.setProperty('--op', op.toFixed(3));
      el.style.zIndex = String(Math.round(12 - Math.abs(u) * 2));
      el.style.pointerEvents = op < 0.25 ? 'none' : '';
    });
  }

  function stepDesktopStickerScroll() {
    desktopStickerScrollRaf = null;
    if (!elDeckStickerPile) return;
    var diff = desktopStickerTargetPos - desktopStickerScrollPos;
    if (Math.abs(diff) <= 0.002) {
      desktopStickerScrollPos = desktopStickerTargetPos;
      applyDesktopStickerFanLayout();
      elDeckStickerPile.classList.remove('is-wheel-scrolling');
      if (desktopStickerHovered) {
        var settledHit = document.elementFromPoint(desktopStickerWheelX, desktopStickerWheelY);
        var settledItem = settledHit && settledHit.closest ? settledHit.closest('.deck-sticker-item') : null;
        if (settledItem && elDeckStickerPile.contains(settledItem)) {
          showDeckStickerInfo(settledItem.getAttribute('data-sticker-id'));
        }
      }
      return;
    }
    desktopStickerScrollPos += diff * 0.22;
    applyDesktopStickerFanLayout();
    if (desktopStickerHovered) {
      var hit = document.elementFromPoint(desktopStickerWheelX, desktopStickerWheelY);
      var hitItem = hit && hit.closest ? hit.closest('.deck-sticker-item') : null;
      if (hitItem && elDeckStickerPile.contains(hitItem)) {
        showDeckStickerInfo(hitItem.getAttribute('data-sticker-id'));
      }
    }
    desktopStickerScrollRaf = requestAnimationFrame(stepDesktopStickerScroll);
  }

  function attachDesktopStickerWheelListeners() {
    if (!elDeckStickerPile || desktopStickerListenersBound) return;
    desktopStickerListenersBound = true;
    elDeckStickerPile.addEventListener('mouseenter', function () {
      desktopStickerHovered = true;
      elDeckStickerPile.classList.remove('is-wheel-scrolling');
      if (elDeckStickerPile.parentElement) elDeckStickerPile.parentElement.classList.add('is-fan-hovered');
      if (!desktopStickerCueShownThisSession && !isMobileDeckViewport() && document.body.classList.contains('is-symmetric-deck-bar')) {
        desktopStickerCueShownThisSession = true;
        if (elDeckStickerPile.parentElement) {
          elDeckStickerPile.parentElement.classList.add('is-scroll-cue-visible');
        }
        if (desktopStickerCueTimer) clearTimeout(desktopStickerCueTimer);
        desktopStickerCueTimer = setTimeout(hideDesktopStickerScrollCue, 3600);
      }
      applyDesktopStickerFanLayout();
    });
    elDeckStickerPile.addEventListener('mouseleave', function () {
      desktopStickerHovered = false;
      elDeckStickerPile.classList.remove('is-wheel-scrolling');
      if (elDeckStickerPile.parentElement) elDeckStickerPile.parentElement.classList.remove('is-fan-hovered');
      hideDesktopStickerScrollCue();
      applyDesktopStickerFanLayout();
      hideDeckStickerInfo();
    });
    elDeckStickerPile.addEventListener('wheel', function (e) {
      if (isMobileDeckViewport()) return;
      e.preventDefault();
      e.stopPropagation();
      hideDesktopStickerScrollCue();
      desktopStickerWheelX = e.clientX;
      desktopStickerWheelY = e.clientY;
      elDeckStickerPile.classList.add('is-wheel-scrolling');
      var delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      desktopStickerTargetPos += Math.max(-1.4, Math.min(1.4, delta / 110));
      if (!desktopStickerScrollRaf) {
        desktopStickerScrollRaf = requestAnimationFrame(stepDesktopStickerScroll);
      }
    }, { passive: false });
  }

  function renderDeckStickerPile() {
    if (!elDeckStickerPile) return;
    elDeckStickerPile.innerHTML = DECK_STICKERS.map(function (s, idx) {
      return (
        '<div class="deck-sticker-item sticker-id-' + escapeHtml(s.id) + '" data-sticker-id="' + escapeHtml(s.id) + '" style="--i:' + idx + '">' +
          '<img src="' + s.src + '" alt="' + escapeHtml(s.label) + '" draggable="false" />' +
        '</div>'
      );
    }).join('');
    elDeckStickerPile.querySelectorAll('.deck-sticker-item').forEach(function (item) {
      item.addEventListener('pointerdown', function (e) {
        var stickerId = item.getAttribute('data-sticker-id');
        if (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) {
          elDeckStickerPile.classList.add('is-mobile-open');
          showDeckStickerInfo(stickerId);
        }
        startStickerDrag(e, { stickerId: stickerId, sourceDeckId: null, uid: null });
      });
      item.addEventListener('mouseenter', function () {
        showDeckStickerInfo(item.getAttribute('data-sticker-id'));
      });
      item.addEventListener('mouseleave', hideDeckStickerInfo);
    });
    attachDesktopStickerWheelListeners();
    applyDesktopStickerFanLayout();
    renderMobileStickerStrip();
  }

  document.addEventListener('pointerdown', function (e) {
    if (!elDeckStickerPile) return;
    if (e.target && e.target.closest && e.target.closest('#deck-sticker-dock')) return;
    if (elDeckStickerPile.classList.contains('is-mobile-open')) {
      elDeckStickerPile.classList.remove('is-mobile-open');
      hideDeckStickerInfo();
    }
  });

  function ensureDeckVisibleInBar(deckId) {
    if (!deckId || deckId === 'all' || deckId === 'unassigned') return;
    var activeDecks = getActiveDecks();
    var idx = activeDecks.findIndex(function (d) { return d.id === deckId; });
    if (idx < 0) return;
    var visibleCount = getDeckBarVisibleCount();
    var off = state.deckBarOffset || 0;
    if (idx < off) {
      state.deckBarOffset = idx;
    } else if (idx >= off + visibleCount) {
      state.deckBarOffset = idx - visibleCount + 1;
    }
  }

  function buildDeckPeekMarkup(deck, dir) {
    if (!deck) {
      return '<span class="deck-peek-slot is-empty is-' + dir + '" aria-hidden="true"></span>';
    }
    var deckTasks = state.tasks.filter(function (t) { return t.deckId === deck.id; });
    var dirTitle = dir === 'prev' ? 'Vorheriges Deck anzeigen: ' : 'Nächstes Deck anzeigen: ';
    return (
      '<button type="button" class="deck-peek-slot is-' + dir + '" data-peek-dir="' + dir + '" title="' + escapeHtml(dirTitle + (deck.name || '')) + '">' +
        '<span class="deckbox-card is-peek-deck" style="--deck-color:' + escapeHtml(deck.color || '#CD1719') + '" aria-hidden="true">' +
          '<span class="deckbox-tab"></span>' +
          '<span class="deckbox-body">' +
            '<span class="deckbox-count">' + deckTasks.length + '</span>' +
            buildDeckArtMarkup(deck) +
            buildDeckStickersMarkup(deck) +
          '</span>' +
          '<span class="deckbox-label-wrap"><span class="deckbox-name">' + escapeHtml(deck.name) + '</span></span>' +
        '</span>' +
      '</button>'
    );
  }

  function syncMobileCenteredDeck(centerIdx) {
    if (!elProjectDeckList) return;
    var cards = elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]');
    var stepPx = Math.max(1, getMobileDeckScrollStep());
    var scrollLeft = elProjectDeckList.scrollLeft;
    cards.forEach(function (card, idx) {
      var dist = Math.abs((idx * stepPx) - scrollLeft) / stepPx;
      var t = Math.max(0, Math.min(1, 1 - dist));
      var eased = t * t * (3 - 2 * t);
      card.style.setProperty('--mobile-focus', eased.toFixed(3));
      card.classList.toggle('is-mobile-centered', idx === centerIdx);
    });
  }

  function renderProjectDeckBar() {
    if (!elProjectDeckList) return;
    var isAllActive = state.activeDeckId === 'all';
    if (elAllDecksToggle) {
      elAllDecksToggle.classList.toggle('is-active', isAllActive);
      elAllDecksToggle.setAttribute('aria-checked', String(isAllActive));
    }
    var activeDecks = getActiveDecks();
    var mobileScroll = isMobileDeckViewport();
    var prevScrollLeft = mobileScroll ? elProjectDeckList.scrollLeft : 0;
    var visibleCount = getDeckBarVisibleCount();
    var maxOffset = Math.max(0, activeDecks.length - visibleCount);
    state.deckBarOffset = Math.max(0, Math.min(maxOffset, state.deckBarOffset || 0));
    if (elDeckCarouselNav) {
      elDeckCarouselNav.hidden = maxOffset === 0;
      if (elDeckPrevBtn) elDeckPrevBtn.disabled = state.deckBarOffset <= 0;
      if (elDeckNextBtn) elDeckNextBtn.disabled = state.deckBarOffset >= maxOffset;
      if (elDeckCarouselDots) {
        var dotBtns = [];
        for (var di = 0; di <= maxOffset; di++) {
          dotBtns.push('<button type="button" class="deck-carousel-dot' + (di === state.deckBarOffset ? ' is-active' : '') + '" data-deck-offset="' + di + '" aria-label="Deck-Position ' + (di + 1) + '"></button>');
        }
        elDeckCarouselDots.innerHTML = dotBtns.join('');
      }
    }
    var visibleDecks = mobileScroll
      ? activeDecks
      : activeDecks.slice(state.deckBarOffset, state.deckBarOffset + visibleCount);
    var boxes = [];
    if (!mobileScroll && maxOffset > 0) {
      var prevDeck = state.deckBarOffset > 0 ? activeDecks[state.deckBarOffset - 1] : null;
      boxes.push(buildDeckPeekMarkup(prevDeck, 'prev'));
    }
    visibleDecks.forEach(function (d) {
      var deckTasks = state.tasks.filter(function (t) { return t.deckId === d.id; });
      var active = state.activeDeckId === d.id;
      var visuallyOpen = (active || closingAnimDeckId === d.id);
      boxes.push(
        '<button type="button" class="deckbox-card' + (visuallyOpen ? ' is-active' : '') + (closedHoverLockDeckId === d.id ? ' is-hover-locked' : '') + '" data-deck-id="' + escapeHtml(d.id) + '" style="--deck-color:' + escapeHtml(d.color || '#CD1719') + '" role="tab" aria-selected="' + active + '">' +
          '<span class="deckbox-tab" aria-hidden="true"></span>' +
          buildDeckFanMarkup(deckTasks) +
          '<span class="deckbox-body">' +
            '<span class="deckbox-edit-badge" aria-hidden="true">✎</span>' +
            '<span class="deckbox-count">' + deckTasks.length + '</span>' +
            buildDeckArtMarkup(d) +
            buildDeckStickersMarkup(d) +
          '</span>' +
          '<span class="deckbox-label-wrap"><span class="deckbox-name">' + escapeHtml(d.name) + '</span></span>' +
        '</button>'
      );
    });
    justLandedStickerUid = null;
    if (!mobileScroll && maxOffset > 0) {
      var nextDeck = state.deckBarOffset < maxOffset ? activeDecks[state.deckBarOffset + visibleCount] : null;
      boxes.push(buildDeckPeekMarkup(nextDeck, 'next'));
    }
    elProjectDeckList.innerHTML = boxes.join('');
    if (mobileScroll) {
      if (prevScrollLeft > 0) {
        elProjectDeckList.scrollLeft = prevScrollLeft;
      } else if (state.deckBarOffset > 0) {
        elProjectDeckList.scrollLeft = state.deckBarOffset * getMobileDeckScrollStep();
      }
      var centeredIdx = prevScrollLeft > 0
        ? Math.max(0, Math.min(Math.max(0, activeDecks.length - 1), Math.round(elProjectDeckList.scrollLeft / getMobileDeckScrollStep())))
        : (state.deckBarOffset || 0);
      syncMobileCenteredDeck(centeredIdx);
    }
    syncDeckArtAspects(elProjectDeckList);
    if (closingAnimDeckId) {
      var animId = closingAnimDeckId;
      closingAnimDeckId = null;
      var closingBtn = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + animId + '"]');
      if (closingBtn) {
        void closingBtn.offsetWidth;
        requestAnimationFrame(function () {
          closingBtn.classList.remove('is-active');
        });
      }
    }
    if (closedHoverLockDeckId) {
      var lockedBtn = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + closedHoverLockDeckId + '"]');
      if (lockedBtn) {
        lockedBtn.addEventListener('mouseleave', function () {
          closedHoverLockDeckId = null;
          lockedBtn.classList.remove('is-hover-locked');
        }, { once: true });
      } else {
        closedHoverLockDeckId = null;
      }
    }
    elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]:not(.is-add-box)').forEach(function (box) {
      attachSimeySpring(box, 4.5);
      var boxDeckId = box.getAttribute('data-deck-id');
      if (boxDeckId && boxDeckId !== 'all') {
        attachDeckDrag(box, boxDeckId, false);
      }
    });
    elProjectDeckList.querySelectorAll('.deck-peek-slot[data-peek-dir]').forEach(function (peekBtn) {
      peekBtn.addEventListener('click', function () {
        var dir = peekBtn.getAttribute('data-peek-dir');
        var maxOff = Math.max(0, getActiveDecks().length - getDeckBarVisibleCount());
        if (dir === 'prev' && (state.deckBarOffset || 0) > 0) {
          state.deckBarOffset -= 1;
          renderProjectDeckBar();
          triggerDeckRackSway(-1, 1);
        } else if (dir === 'next' && (state.deckBarOffset || 0) < maxOff) {
          state.deckBarOffset = (state.deckBarOffset || 0) + 1;
          renderProjectDeckBar();
          triggerDeckRackSway(1, 1);
        }
      });
    });
    elProjectDeckList.querySelectorAll('.deckbox-placed-sticker').forEach(function (stEl) {
      if (stEl.closest('.is-peek-deck')) return;
      var sDeckId = stEl.getAttribute('data-deck-id');
      var sUid = stEl.getAttribute('data-sticker-uid');
      var sId = stEl.getAttribute('data-sticker-id');

      stEl.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        if (state.activeDeckId !== sDeckId) return;
        var sDeck = getDeckById(sDeckId);
        var entry = sDeck && Array.isArray(sDeck.stickers) ? sDeck.stickers.find(function (x) { return x.uid === sUid; }) : null;
        var sRot = entry && typeof entry.rot === 'number' ? entry.rot : 0;

        if (isMobileDeckViewport()) {
          var pHoldTimer = null;
          var pStartX = e.clientX;
          var pStartY = e.clientY;
          var pLastX = pStartX;
          var pLastY = pStartY;

          function cancelPlacedHold() {
            if (pHoldTimer) {
              clearTimeout(pHoldTimer);
              pHoldTimer = null;
            }
            window.removeEventListener('pointermove', onPlacedMove);
            window.removeEventListener('pointerup', cancelPlacedHold);
            window.removeEventListener('pointercancel', cancelPlacedHold);
            window.removeEventListener('touchmove', onPlacedTouchMove);
            window.removeEventListener('touchend', cancelPlacedHold);
            if (elProjectDeckList) elProjectDeckList.removeEventListener('scroll', cancelPlacedHold);
          }

          function onPlacedMove(mv) {
            pLastX = mv.clientX;
            pLastY = mv.clientY;
            if (Math.hypot(mv.clientX - pStartX, mv.clientY - pStartY) > 6) {
              cancelPlacedHold();
            }
          }

          function onPlacedTouchMove(tv) {
            if (!tv.touches || !tv.touches[0]) return;
            pLastX = tv.touches[0].clientX;
            pLastY = tv.touches[0].clientY;
            if (Math.hypot(pLastX - pStartX, pLastY - pStartY) > 6) {
              cancelPlacedHold();
            }
          }

          window.addEventListener('pointermove', onPlacedMove);
          window.addEventListener('pointerup', cancelPlacedHold);
          window.addEventListener('pointercancel', cancelPlacedHold);
          window.addEventListener('touchmove', onPlacedTouchMove, { passive: true });
          window.addEventListener('touchend', cancelPlacedHold, { passive: true });
          if (elProjectDeckList) elProjectDeckList.addEventListener('scroll', cancelPlacedHold, { passive: true });
          pHoldTimer = setTimeout(function () {
            pHoldTimer = null;
            cancelPlacedHold();
            if (navigator.vibrate) {
              try { navigator.vibrate(18); } catch (_) {}
            }
            startStickerDrag(
              { button: 0, clientX: pLastX, clientY: pLastY, preventDefault: function () {} },
              {
                stickerId: sId,
                sourceDeckId: sDeckId,
                uid: sUid,
                rot: sRot,
                sourceEl: stEl,
                isTouchDrag: true,
                activeDeckOnly: true
              }
            );
          }, 320);
          return;
        }

        e.stopPropagation();
        startStickerDrag(e, {
          stickerId: sId,
          sourceDeckId: sDeckId,
          uid: sUid,
          rot: sRot,
          sourceEl: stEl
        });
      });
      stEl.addEventListener('mouseenter', function () {
        showDeckStickerInfo(stEl.getAttribute('data-sticker-id'));
      });
      stEl.addEventListener('mouseleave', hideDeckStickerInfo);
      stEl.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        e.stopPropagation();
        hideDeckStickerInfo();
        var sDeckId = stEl.getAttribute('data-deck-id');
        var sUid = stEl.getAttribute('data-sticker-uid');
        var sDeck = getDeckById(sDeckId);
        if (sDeck && Array.isArray(sDeck.stickers)) {
          sDeck.stickers = sDeck.stickers.filter(function (x) { return x.uid !== sUid; });
          saveDecks();
          renderProjectDeckBar();
          spawnStickerBurst(e.clientX, e.clientY, true);
        }
      });
    });
    elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (suppressNextDeckClick) {
          suppressNextDeckClick = false;
          return;
        }
        var nextId = btn.getAttribute('data-deck-id') || 'all';
        if (state.editMode && nextId !== 'all') {
          openDeckModal(nextId);
          return;
        }
        var prevActiveId = state.activeDeckId;
        var isClosing = (nextId === prevActiveId);
        var applyDeckSwitch = function () {
          closingAnimDeckId = (prevActiveId && prevActiveId !== 'unassigned') ? prevActiveId : null;
          closedHoverLockDeckId = isClosing ? nextId : null;
          state.activeDeckId = isClosing ? 'unassigned' : nextId;
          if (state.filterStatus === 'today' || state.filterStatus === 'archive' || state.filterStatus === 'all') {
            state.filterStatus = 'open';
            syncTabButtons();
          }
          saveDecks();
          renderGrid();
          if (elGrid) {
            clearTimeout(renderProjectDeckBar._switchTimer);
            elGrid.classList.remove('is-deck-switching');
            var gridRect = elGrid.getBoundingClientRect();
            var srcCx = gridRect.left + gridRect.width / 2;
            var srcCy = Math.max(window.innerHeight + 90, gridRect.top + 380);
            var wraps = elGrid.querySelectorAll('.card-slot.has-card .poke-card-wrap');
            var maxDelay = 0;
            wraps.forEach(function (wrap, idx) {
              var r = wrap.getBoundingClientRect();
              var dx = Math.max(-380, Math.min(380, Math.round(srcCx - (r.left + r.width / 2))));
              var dy = Math.max(180, Math.min(440, Math.round(srcCy - (r.top + r.height / 2))));
              var rot = Math.max(-16, Math.min(16, Math.round(dx * 0.032))) + (idx % 2 === 0 ? -3 : 3);
              var delay = Math.min(idx, 18) * 58;
              if (delay > maxDelay) maxDelay = delay;
              wrap.style.setProperty('--deal-x', dx + 'px');
              wrap.style.setProperty('--deal-y', dy + 'px');
              wrap.style.setProperty('--deal-rot', rot + 'deg');
              wrap.style.setProperty('--deal-delay', delay + 'ms');
            });
            void elGrid.offsetWidth;
            elGrid.classList.add('is-deck-switching');
            renderProjectDeckBar._switchTimer = setTimeout(function () {
              if (!elGrid) return;
              elGrid.classList.remove('is-deck-switching');
              elGrid.querySelectorAll('.poke-card-wrap').forEach(function (wrap) {
                wrap.style.removeProperty('--deal-x');
                wrap.style.removeProperty('--deal-y');
                wrap.style.removeProperty('--deal-rot');
                wrap.style.removeProperty('--deal-delay');
              });
            }, maxDelay + 440);
          }
        };
        if (state.filterStatus === 'archive') {
          shakeArchiveStrap();
          return;
        } else {
          applyDeckSwitch();
        }
      });
    });
    applyDeckRackSwayToDom();
  }

  var deckRackSway = { angle: 0, vel: 0, raf: null, lastTs: 0 };

  function applyDeckRackSwayToDom() {
    if (!elProjectDeckList || !deckRackSway) return;
    var cards = elProjectDeckList.querySelectorAll('.deckbox-card:not(.is-add-box)');
    if (!cards.length) return;
    var settled = Math.abs(deckRackSway.angle) < 0.04 && Math.abs(deckRackSway.vel) < 0.15;
    cards.forEach(function (card, idx) {
      if (settled) {
        card.style.removeProperty('--deck-sway');
        return;
      }
      var mult = 1 + (idx - 1.5) * 0.05;
      var deg = Math.max(-6.5, Math.min(6.5, deckRackSway.angle * mult));
      card.style.setProperty('--deck-sway', deg.toFixed(2) + 'deg');
    });
  }

  function stepDeckRackSway(ts) {
    deckRackSway.raf = null;
    var prevTs = deckRackSway.lastTs || ts;
    deckRackSway.lastTs = ts;
    var dt = Math.min(0.032, Math.max(0.004, (ts - prevTs) / 1000));
    var stiffness = 58;
    var damping = 9.2;
    var accel = -stiffness * deckRackSway.angle - damping * deckRackSway.vel;
    deckRackSway.vel += accel * dt;
    deckRackSway.angle += deckRackSway.vel * dt;
    if (Math.abs(deckRackSway.angle) < 0.04 && Math.abs(deckRackSway.vel) < 0.15) {
      deckRackSway.angle = 0;
      deckRackSway.vel = 0;
      deckRackSway.lastTs = 0;
      applyDeckRackSwayToDom();
      return;
    }
    applyDeckRackSwayToDom();
    deckRackSway.raf = requestAnimationFrame(stepDeckRackSway);
  }

  function triggerDeckRackSway(dir, strength) {
    if (!elProjectDeckList || !dir) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    deckRackSway.vel = Math.max(-55, Math.min(55, deckRackSway.vel + (-dir * 28 * (strength || 1))));
    if (!deckRackSway.raf) {
      deckRackSway.lastTs = performance.now();
      deckRackSway.raf = requestAnimationFrame(stepDeckRackSway);
    }
  }

  if (elDeckPrevBtn) {
    elDeckPrevBtn.addEventListener('click', function () {
      if ((state.deckBarOffset || 0) > 0) {
        state.deckBarOffset -= 1;
        renderProjectDeckBar();
        triggerDeckRackSway(-1, 1);
      }
    });
  }
  if (elDeckNextBtn) {
    elDeckNextBtn.addEventListener('click', function () {
      var maxOff = Math.max(0, getActiveDecks().length - getDeckBarVisibleCount());
      if ((state.deckBarOffset || 0) < maxOff) {
        state.deckBarOffset = (state.deckBarOffset || 0) + 1;
        renderProjectDeckBar();
        triggerDeckRackSway(1, 1);
      }
    });
  }
  if (elDeckCarouselDots) {
    elDeckCarouselDots.addEventListener('click', function (ev) {
      var dot = ev.target.closest('.deck-carousel-dot[data-deck-offset]');
      if (!dot) return;
      var nextOff = parseInt(dot.getAttribute('data-deck-offset'), 10);
      if (!isNaN(nextOff)) {
        var prevOff = state.deckBarOffset || 0;
        state.deckBarOffset = nextOff;
        if (isMobileDeckViewport() && elProjectDeckList) {
          elProjectDeckList.scrollTo({
            left: nextOff * getMobileDeckScrollStep(),
            behavior: 'smooth'
          });
        } else {
          renderProjectDeckBar();
        }
        if (nextOff !== prevOff) {
          triggerDeckRackSway(nextOff > prevOff ? 1 : -1, Math.min(1.5, Math.abs(nextOff - prevOff) * 0.65));
        }
      }
    });
  }
  if (elProjectDeckBar) {
    var lastWheelStepTs = 0;
    elProjectDeckBar.addEventListener('wheel', function (ev) {
      if (isMobileDeckViewport()) return;
      var maxOff = Math.max(0, getActiveDecks().length - getDeckBarVisibleCount());
      if (maxOff <= 0) return;
      var delta = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
      if (Math.abs(delta) < 6) return;
      ev.preventDefault();
      var now = Date.now();
      if (now - lastWheelStepTs < 110) return;
      lastWheelStepTs = now;
      var step = delta > 0 ? 1 : -1;
      var next = Math.max(0, Math.min(maxOff, (state.deckBarOffset || 0) + step));
      if (next !== state.deckBarOffset) {
        state.deckBarOffset = next;
        renderProjectDeckBar();
        triggerDeckRackSway(step, 1.05);
      }
    }, { passive: false });
  }
  if (elProjectDeckList) {
    var mobileScrollRaf = null;
    var lastMobileScrollLeft = elProjectDeckList.scrollLeft || 0;
    elProjectDeckList.addEventListener('scroll', function () {
      if (!isMobileDeckViewport() || mobileScrollRaf) return;
      mobileScrollRaf = requestAnimationFrame(function () {
        mobileScrollRaf = null;
        if (!elProjectDeckList || !isMobileDeckViewport()) return;
        var curLeft = elProjectDeckList.scrollLeft || 0;
        var dx = curLeft - lastMobileScrollLeft;
        lastMobileScrollLeft = curLeft;
        if (Math.abs(dx) > 1.5) {
          triggerDeckRackSway(dx > 0 ? 1 : -1, Math.min(0.9, Math.abs(dx) / 28));
        }
        var stepPx = getMobileDeckScrollStep();
        if (!stepPx || stepPx <= 0) return;
        var maxOff = Math.max(0, getActiveDecks().length - DECK_BAR_VISIBLE_COUNT_MOBILE);
        var nextOff = Math.max(0, Math.min(maxOff, Math.round(elProjectDeckList.scrollLeft / stepPx)));
        state.deckBarOffset = nextOff;
        syncMobileCenteredDeck(nextOff);
        if (elDeckCarouselDots) {
          elDeckCarouselDots.querySelectorAll('.deck-carousel-dot[data-deck-offset]').forEach(function (dot) {
            var dOff = parseInt(dot.getAttribute('data-deck-offset'), 10);
            dot.classList.toggle('is-active', dOff === nextOff);
          });
        }
      });
    }, { passive: true });
  }
  if (window.matchMedia) {
    var mqMobileDecks = window.matchMedia('(max-width: 768px)');
    var onMobileDeckBp = function () {
      ensureDeckVisibleInBar(state.activeDeckId);
      renderProjectDeckBar();
    };
    if (mqMobileDecks.addEventListener) mqMobileDecks.addEventListener('change', onMobileDeckBp);
    else if (mqMobileDecks.addListener) mqMobileDecks.addListener(onMobileDeckBp);
  }

  if (elAllDecksToggle) {
    elAllDecksToggle.addEventListener('click', function () {
      if (state.filterStatus === 'archive') {
        shakeArchiveStrap();
        return;
      }
      var prevActiveId = state.activeDeckId;
      var isClosingAll = (prevActiveId === 'all');
      closingAnimDeckId = (prevActiveId && prevActiveId !== 'unassigned' && prevActiveId !== 'all') ? prevActiveId : null;
      closedHoverLockDeckId = null;
      state.activeDeckId = isClosingAll ? 'unassigned' : 'all';
      if (state.filterStatus === 'today') {
        state.filterStatus = 'open';
        syncTabButtons();
      }
      saveDecks();
      renderGrid();
    });
  }

  if (elActiveDeckFolderBtn) {
    elActiveDeckFolderBtn.addEventListener('click', function () {
      var activeDeck = state.activeDeckId !== 'all' ? getDeckById(state.activeDeckId) : null;
      if (activeDeck && activeDeck.folderPath) {
        openProjectFolder(activeDeck.folderPath);
      }
    });
  }

  function renderDeckManagerList() {
    if (!elDeckManagerList) return;
    elDeckManagerList.innerHTML = state.decks.map(function (d) {
      var deckTasks = state.tasks.filter(function (t) { return t.deckId === d.id; });
      var openCnt = deckTasks.filter(function (t) { return t.status === 'open'; }).length;
      var folderInfo = d.folderPath ? ' · 📁 ' + d.folderPath : ' · Kein Standard-Ordner';
      var archLabel = d.archived ? ' · 📦 Archiviert' : '';
      var thumbHtml = d.imageData
        ? '<img class="deck-manager-thumb" src="' + escapeHtml(d.imageData) + '" alt="" style="--deck-color:' + escapeHtml(d.color || '#CD1719') + '" />'
        : '<div class="deck-manager-thumb" style="--deck-color:' + escapeHtml(d.color || '#CD1719') + '"></div>';
      var clearImgBtn = d.imageData
        ? '<button type="button" class="btn-deck-row" data-deck-act="clear-image" data-deck-id="' + escapeHtml(d.id) + '" title="Cover-Bild entfernen">🖼✕</button>'
        : '';
      return (
        '<div class="deck-manager-row" style="--deck-color:' + escapeHtml(d.color || '#CD1719') + '">' +
          '<div class="deck-manager-left">' +
            thumbHtml +
            '<div class="deck-manager-meta">' +
              '<span class="deck-manager-name">' + escapeHtml(d.name) + '</span>' +
              '<span class="deck-manager-sub">' + openCnt + ' offen / ' + deckTasks.length + ' gesamt' + escapeHtml(folderInfo + archLabel) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="deck-row-actions">' +
            '<button type="button" class="btn-deck-row" data-deck-act="image" data-deck-id="' + escapeHtml(d.id) + '" title="Deck-Cover wählen">🖼</button>' +
            clearImgBtn +
            '<button type="button" class="btn-deck-row" data-deck-act="rename" data-deck-id="' + escapeHtml(d.id) + '" title="Deck umbenennen">✎</button>' +
            '<button type="button" class="btn-deck-row is-danger" data-deck-act="delete" data-deck-id="' + escapeHtml(d.id) + '" title="' + (d.archived ? 'Deck endgültig löschen' : 'Deck ins Archiv verschieben') + '">' + (d.archived ? '🗑' : '📦') + '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    elDeckManagerList.querySelectorAll('.btn-deck-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-deck-act');
        var id = btn.getAttribute('data-deck-id');
        var deck = getDeckById(id);
        if (!deck) return;
        if (act === 'image') {
          state.editingDeckImageId = id;
          if (elDeckRowImgInput) {
            elDeckRowImgInput.value = '';
            elDeckRowImgInput.click();
          }
        } else if (act === 'clear-image') {
          deck.imageData = null;
          saveDecks();
          renderDeckManagerList();
          renderProjectDeckBar();
          showToast('🖼 Deck-Cover zurückgesetzt', false);
        } else if (act === 'rename') {
          var nextName = window.prompt('Neuer Name für das Projekt-Deck:', deck.name);
          if (!nextName || !nextName.trim()) return;
          deck.name = nextName.trim().slice(0, 36);
          saveDecks();
          populateDeckSelects();
          renderProjectDeckBar();
          renderDeckManagerList();
          showToast('✎ Deck umbenannt in „' + deck.name + '“', false);
        } else if (act === 'delete') {
          if (!deck.archived) {
            deck.archived = true;
            deck.archivedAt = Date.now();
            if (state.activeDeckId === id) state.activeDeckId = 'all';
          } else {
            state.decks = state.decks.filter(function (x) { return x.id !== id; });
            state.tasks.forEach(function (t) {
              if (t.deckId === id) t.deckId = '';
            });
            if (state.activeDeckId === id) state.activeDeckId = 'all';
          }
          saveDecks();
          saveState();
          populateDeckSelects();
          renderDeckManagerList();
          renderGrid();
        }
      });
    });
  }

  var DECK_DELETE_HOLD_MS = 4000;
  var deckDeleteHoldTimer = null;
  var deckDeleteHoldInterval = null;
  var deckDeleteHoldStartTs = 0;

  function cancelDeckDeleteHold(showHint) {
    var wasHolding = !!(deckDeleteHoldTimer || deckDeleteHoldInterval);
    if (deckDeleteHoldTimer) {
      clearTimeout(deckDeleteHoldTimer);
      deckDeleteHoldTimer = null;
    }
    if (deckDeleteHoldInterval) {
      clearInterval(deckDeleteHoldInterval);
      deckDeleteHoldInterval = null;
    }
    deckDeleteHoldStartTs = 0;
    if (elDeleteDeckBtn) {
      elDeleteDeckBtn.classList.remove('is-holding-delete');
      elDeleteDeckBtn.textContent = '🗑 Löschen';
    }
    if (showHint && wasHolding) {
      showToast('🗑 Zum endgültigen Löschen 4 Sekunden gedrückt halten', false);
    }
  }

  function prepareDeckModalContent(deck) {
    cancelDeckDeleteHold(false);
    state.editingDeckId = deck ? deck.id : null;

    if (deck) {
      if (elDeckModalTitle) elDeckModalTitle.textContent = 'Projekt-Deck bearbeiten';
      if (elCreateDeckBtn) elCreateDeckBtn.textContent = '✓ Änderungen speichern';
      if (elDeleteDeckBtn) {
        elDeleteDeckBtn.hidden = false;
        elDeleteDeckBtn.disabled = false;
        elDeleteDeckBtn.textContent = '🗑 Löschen';
        elDeleteDeckBtn.title = 'Zum endgültigen Löschen 4 Sekunden gedrückt halten';
      }
      if (elDeckNameInput) elDeckNameInput.value = deck.name || '';
      if (elDeckFolderInput) elDeckFolderInput.value = deck.folderPath || '';
      state.newDeckColor = deck.color || '#CD1719';
      syncDeckColorSwatches(state.newDeckColor);
      state.pendingDeckImageData = deck.imageData || null;
      state.pendingDeckImageFit = deck.imageFit === 'contain' ? 'contain' : 'cover';
      state.pendingDeckImageZoom = typeof deck.imageZoom === 'number' ? deck.imageZoom : 1;
      state.pendingDeckImageOffsetX = typeof deck.imageOffsetX === 'number' ? deck.imageOffsetX : 0;
      state.pendingDeckImageOffsetY = typeof deck.imageOffsetY === 'number' ? deck.imageOffsetY : 0;
      syncDeckImagePreviewUi();
    } else {
      if (elDeckModalTitle) elDeckModalTitle.textContent = 'Neues Projekt-Deck erstellen';
      if (elCreateDeckBtn) elCreateDeckBtn.textContent = '✦ Deck anlegen';
      if (elDeleteDeckBtn) elDeleteDeckBtn.hidden = true;
      if (elDeckNameInput) elDeckNameInput.value = '';
      if (elDeckFolderInput) elDeckFolderInput.value = '';
      state.newDeckColor = '#CD1719';
      syncDeckColorSwatches(state.newDeckColor);
      setPendingDeckImage(null);
    }

    renderDeckManagerList();
    renderDeckLivePreview();
    syncDeckCropUi();
    syncOpenFolderBtnState(elDeckFolderInput, elDeckCopyFolderBtn);
    setDeckCropDrawerOpen(false);
  }

  function clearDualCreateBodyClasses() {
    document.body.classList.remove(
      'is-dual-create-open',
      'dual-create-active-card',
      'dual-create-active-deck',
      'is-dual-switching',
      'is-dual-no-transition'
    );
  }

  function setStageDualSlot(stageEl, slot, side) {
    if (!stageEl) return;
    stageEl.style.setProperty('--dual-slot', String(slot));
    if (side) {
      stageEl.setAttribute('data-dual-side', side);
    } else {
      stageEl.removeAttribute('data-dual-side');
    }
  }

  function resetDualMirrorStage(stageEl) {
    if (!stageEl) return;
    stageEl.innerHTML = '';
    stageEl.style.removeProperty('--dual-slot');
    stageEl.removeAttribute('data-dual-side');
  }

  function populateDualMirror(targetStage, panelType) {
    if (!targetStage) return;
    var src = panelType === 'deck'
      ? (elDeckModalStage ? elDeckModalStage.querySelector('.deck-modal-card') : null)
      : (elForgeModalStage ? elForgeModalStage.querySelector('.forge-card') : null);
    if (!src) return;
    var clone = src.cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(function (node) {
      node.removeAttribute('id');
    });
    var srcFields = src.querySelectorAll('input, select, textarea');
    var cloneFields = clone.querySelectorAll('input, select, textarea');
    srcFields.forEach(function (field, idx) {
      if (cloneFields[idx]) cloneFields[idx].value = field.value;
    });
    targetStage.innerHTML = '';
    targetStage.appendChild(clone);
  }

  function switchDualCreate(targetPanel, direction) {
    if (!dualCreateMode) return;
    var next = (targetPanel === 'deck') ? 'deck' : 'card';
    if (dualCreateMode === next) return;
    var dir = direction < 0 ? -1 : 1;
    var incomingSide = dir > 0 ? 'right' : 'left';
    var outgoingSide = dir > 0 ? 'left' : 'right';
    var leavingType = dualCreateMode;

    var enteringEl = next === 'deck' ? elDeckModalStage : elForgeModalStage;
    var leavingEl = next === 'deck' ? elForgeModalStage : elDeckModalStage;
    if (!enteringEl || !leavingEl) return;

    if (dualMirrorRefreshTimer) {
      clearTimeout(dualMirrorRefreshTimer);
      dualMirrorRefreshTimer = null;
    }

    if (next === 'deck') {
      setForgeDrawerOpen(false);
    } else {
      setDeckCropDrawerOpen(false);
    }

    // Bevor der Slide startet: ggf. echtes Panel auf Eingangsseite tauschen und Reserve-Mirror stufen
    var needsOppositeSwap = enteringEl.getAttribute('data-dual-side') !== incomingSide;
    if (needsOppositeSwap || spareDualMirror) {
      document.body.classList.add('is-dual-no-transition');
      if (needsOppositeSwap) {
        populateDualMirror(activeDualMirror, next);
        setStageDualSlot(enteringEl, dir, incomingSide);
        setStageDualSlot(activeDualMirror, -dir, outgoingSide);
      }
      if (spareDualMirror) {
        populateDualMirror(spareDualMirror, leavingType);
        setStageDualSlot(spareDualMirror, 2 * dir, 'off');
      }
      if (enteringEl) void enteringEl.offsetWidth;
      if (spareDualMirror) void spareDualMirror.offsetWidth;
      document.body.classList.remove('is-dual-no-transition');
    }

    dualCreateMode = next;
    document.body.classList.add('is-dual-switching');
    document.body.classList.toggle('dual-create-active-card', next === 'card');
    document.body.classList.toggle('dual-create-active-deck', next === 'deck');

    var outgoingMirror = activeDualMirror;
    var incomingMirror = spareDualMirror;

    setStageDualSlot(enteringEl, 0, 'center');
    setStageDualSlot(leavingEl, -dir, outgoingSide);
    setStageDualSlot(outgoingMirror, -2 * dir, 'off');
    setStageDualSlot(incomingMirror, dir, incomingSide);

    if (incomingMirror && outgoingMirror) {
      activeDualMirror = incomingMirror;
      spareDualMirror = outgoingMirror;
    }

    dualMirrorRefreshTimer = setTimeout(function () {
      dualMirrorRefreshTimer = null;
      if (outgoingMirror && outgoingMirror !== activeDualMirror) {
        resetDualMirrorStage(outgoingMirror);
      }
    }, 460);

    if (next === 'deck' && elDeckNameInput) {
      setTimeout(function () { elDeckNameInput.focus(); }, 220);
    } else if (next === 'card' && elInputTitle) {
      setTimeout(function () { elInputTitle.focus(); }, 220);
    }
  }

  function setDualCreateActive(panel, direction) {
    switchDualCreate(panel, direction || (panel === 'deck' ? 1 : -1));
  }

  function prepareCardCreateModal() {
    if (!elForgeSection) return;
    if (state.editingTaskId) resetForgeForm();
    elForgeSection.classList.remove('is-leaving', 'is-editing-task');
    elForgeSection.hidden = false;
    state.forgeOpen = true;
    if (elForgeDeckSelect) {
      var targetDeckId = state.activeDeckId === 'unassigned'
        ? ''
        : (state.activeDeckId !== 'all' ? state.activeDeckId : getDefaultDeckId());
      elForgeDeckSelect.value = targetDeckId;
      var activeDeck = getDeckById(targetDeckId);
      if (elInputFolder && !elInputFolder.value.trim() && activeDeck && activeDeck.folderPath) {
        elInputFolder.value = activeDeck.folderPath;
        lastAutoDeckFolder = activeDeck.folderPath;
      }
      syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);
    }
    syncForgeCropUi();
    setForgeDrawerOpen(false);
    applyProportionalCardScale(elForgePreviewSlot);
  }

  function openDualCreate(initialPanel) {
    if (!elForgeSection || !elDeckModal) return;
    if (forgeLeaveTimer) {
      clearTimeout(forgeLeaveTimer);
      forgeLeaveTimer = null;
    }
    if (dualMirrorRefreshTimer) {
      clearTimeout(dualMirrorRefreshTimer);
      dualMirrorRefreshTimer = null;
    }
    var panel = (initialPanel === 'deck') ? 'deck' : 'card';
    var inactiveType = panel === 'card' ? 'deck' : 'card';
    var activeStage = panel === 'card' ? elForgeModalStage : elDeckModalStage;
    var inactiveStage = panel === 'card' ? elDeckModalStage : elForgeModalStage;

    dualCreateMode = panel;
    setCreateMenuOpen(false);
    document.body.classList.add('is-dual-create-open', 'is-dual-switching', 'is-dual-no-transition');
    document.body.classList.toggle('dual-create-active-card', panel === 'card');
    document.body.classList.toggle('dual-create-active-deck', panel === 'deck');

    prepareDeckModalContent(null);
    prepareCardCreateModal();
    elDeckModal.hidden = false;

    activeDualMirror = elDualMirrorA;
    spareDualMirror = elDualMirrorB;
    populateDualMirror(activeDualMirror, inactiveType);
    resetDualMirrorStage(spareDualMirror);
    if (elDualCreateMirror) elDualCreateMirror.hidden = false;

    setStageDualSlot(activeStage, 0, 'center');
    setStageDualSlot(inactiveStage, 1, 'right');
    setStageDualSlot(activeDualMirror, -1, 'left');
    if (spareDualMirror) setStageDualSlot(spareDualMirror, 2, 'off');

    if (activeStage) void activeStage.offsetWidth;
    requestAnimationFrame(function () {
      document.body.classList.remove('is-dual-no-transition');
    });

    if (elForgeToggleBtn) {
      elForgeToggleBtn.classList.add('is-active');
      elForgeToggleBtn.setAttribute('aria-expanded', 'true');
      elForgeToggleBtn.title = 'Erstellen schließen';
    }
    if (panel === 'deck' && elDeckNameInput) {
      setTimeout(function () { elDeckNameInput.focus(); }, 100);
    } else if (panel === 'card' && elInputTitle) {
      setTimeout(function () { elInputTitle.focus(); }, 100);
    }
  }

  function closeDualCreate(immediate) {
    if (dualMirrorRefreshTimer) {
      clearTimeout(dualMirrorRefreshTimer);
      dualMirrorRefreshTimer = null;
    }
    dualCreateMode = null;
    clearDualCreateBodyClasses();
    if (elDualCreateMirror) elDualCreateMirror.hidden = true;
    resetDualMirrorStage(elDualMirrorA);
    resetDualMirrorStage(elDualMirrorB);
    activeDualMirror = elDualMirrorA;
    spareDualMirror = elDualMirrorB;
    [elForgeModalStage, elDeckModalStage].forEach(function (st) {
      if (!st) return;
      st.style.removeProperty('--dual-slot');
      st.removeAttribute('data-dual-side');
    });
    if (elDeckModal) {
      setDeckCropDrawerOpen(false);
      state.editingDeckId = null;
      elDeckModal.hidden = true;
    }
    setForgeOpen(false, immediate);
  }

  function openDeckModal(editDeckId) {
    if (!elDeckModal) return;
    var deck = (typeof editDeckId === 'string' && editDeckId) ? getDeckById(editDeckId) : null;
    if (!deck) {
      if (dualCreateMode) {
        setDualCreateActive('deck');
      } else {
        openDualCreate('deck');
      }
      return;
    }
    dualCreateMode = null;
    clearDualCreateBodyClasses();
    prepareDeckModalContent(deck);
    elDeckModal.hidden = false;
    if (elDeckNameInput) {
      setTimeout(function () { elDeckNameInput.focus(); }, 60);
    }
  }

  function closeDeckModal() {
    if (!elDeckModal) return;
    cancelDeckDeleteHold(false);
    if (dualCreateMode) {
      closeDualCreate(false);
      return;
    }
    setDeckCropDrawerOpen(false);
    state.editingDeckId = null;
    elDeckModal.hidden = true;
  }

  if (elManageDecksBtn) elManageDecksBtn.addEventListener('click', function () { openDeckModal(null); });
  if (elDeckBackdrop) elDeckBackdrop.addEventListener('click', closeDeckModal);
  if (elDeckClose) elDeckClose.addEventListener('click', closeDeckModal);

  if (elDeleteDeckBtn) {
    elDeleteDeckBtn.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
    });
    elDeleteDeckBtn.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || !state.editingDeckId || elDeleteDeckBtn.disabled) return;
      ev.preventDefault();
      cancelDeckDeleteHold(false);
      var targetId = state.editingDeckId;
      deckDeleteHoldStartTs = Date.now();
      elDeleteDeckBtn.classList.add('is-holding-delete');
      elDeleteDeckBtn.textContent = '🗑 Halten (4s)…';

      deckDeleteHoldInterval = setInterval(function () {
        var elapsed = Date.now() - deckDeleteHoldStartTs;
        var remSec = Math.max(1, Math.ceil((DECK_DELETE_HOLD_MS - elapsed) / 1000));
        if (elDeleteDeckBtn) {
          elDeleteDeckBtn.textContent = '🗑 Halten (' + remSec + 's)…';
        }
      }, 200);

      deckDeleteHoldTimer = setTimeout(function () {
        cancelDeckDeleteHold(false);
        if (!state.editingDeckId || state.editingDeckId !== targetId) return;
        var targetDeck = getDeckById(targetId);
        if (!targetDeck) return;
        var deletedName = targetDeck.name || 'Deck';
        state.decks = state.decks.filter(function (x) { return x.id !== targetId; });
        state.tasks.forEach(function (t) {
          if (t.deckId === targetId) t.deckId = '';
        });
        if (state.activeDeckId === targetId) state.activeDeckId = 'all';
        saveDecks();
        saveState();
        populateDeckSelects();
        renderDeckManagerList();
        renderProjectDeckBar();
        renderGrid();
        closeDeckModal();
        showToast('🗑 Deck „' + deletedName + '“ endgültig gelöscht', false);
      }, DECK_DELETE_HOLD_MS);
    });
    elDeleteDeckBtn.addEventListener('pointerup', function () {
      cancelDeckDeleteHold(true);
    });
    elDeleteDeckBtn.addEventListener('pointerleave', function () {
      cancelDeckDeleteHold(false);
    });
    elDeleteDeckBtn.addEventListener('pointercancel', function () {
      cancelDeckDeleteHold(false);
    });
    elDeleteDeckBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      if (ev.detail === 0 && !deckDeleteHoldTimer && state.editingDeckId) {
        showToast('🗑 Zum endgültigen Löschen 4 Sekunden gedrückt halten', false);
      }
    });
  }

  if (elDeckCropToggleBtn) {
    elDeckCropToggleBtn.addEventListener('click', function () {
      var isOpen = !!(elDeckModalStage && elDeckModalStage.classList.contains('is-crop-open'));
      setDeckCropDrawerOpen(!isOpen);
    });
  }
  if (elDeckLivePreview) {
    elDeckLivePreview.title = 'Klicken zum Anpassen (Coverbild)';
    elDeckLivePreview.addEventListener('click', function () {
      var isOpen = !!(elDeckModalStage && elDeckModalStage.classList.contains('is-crop-open'));
      setDeckCropDrawerOpen(!isOpen);
    });
  }
  if (elDeckCropCloseBtn) {
    elDeckCropCloseBtn.addEventListener('click', function () { setDeckCropDrawerOpen(false); });
  }
  if (elDeckClearImgDrawerBtn) {
    elDeckClearImgDrawerBtn.addEventListener('click', function () { setPendingDeckImage(null); });
  }
  if (elDeckFolderInput) {
    elDeckFolderInput.addEventListener('input', function () {
      syncOpenFolderBtnState(elDeckFolderInput, elDeckCopyFolderBtn);
    });
  }
  if (elDeckCopyFolderBtn) {
    elDeckCopyFolderBtn.addEventListener('click', function () {
      openProjectFolder(elDeckFolderInput ? elDeckFolderInput.value : '');
    });
  }

  if (elDeckPickImgBtn && elDeckImgInput) {
    elDeckPickImgBtn.addEventListener('click', function () { elDeckImgInput.click(); });
    elDeckImgInput.addEventListener('change', function () {
      if (elDeckImgInput.files && elDeckImgInput.files[0]) {
        processImageFile(elDeckImgInput.files[0], function (dataUrl) {
          setPendingDeckImage(dataUrl);
        });
      }
    });
  }
  if (elDeckClearImgBtn) {
    elDeckClearImgBtn.addEventListener('click', function () { setPendingDeckImage(null); });
  }
  if (elDeckRowImgInput) {
    elDeckRowImgInput.addEventListener('change', function () {
      if (!state.editingDeckImageId || !elDeckRowImgInput.files || !elDeckRowImgInput.files[0]) return;
      var targetId = state.editingDeckImageId;
      state.editingDeckImageId = null;
      processImageFile(elDeckRowImgInput.files[0], function (dataUrl) {
        var deck = getDeckById(targetId);
        if (!deck) return;
        deck.imageData = dataUrl;
        saveDecks();
        renderDeckManagerList();
        renderProjectDeckBar();
        showToast('🖼 Deck-Cover aktualisiert!', true);
      });
    });
  }

  if (elDeckNameInput) {
    elDeckNameInput.addEventListener('input', renderDeckLivePreview);
  }

  if (elDeckColorPicker) {
    elDeckColorPicker.querySelectorAll('.deck-color-swatch').forEach(function (sw) {
      sw.addEventListener('click', function () {
        state.newDeckColor = sw.getAttribute('data-color') || '#CD1719';
        elDeckColorPicker.querySelectorAll('.deck-color-swatch').forEach(function (s) {
          s.classList.toggle('is-active', s === sw);
        });
        renderDeckLivePreview();
      });
    });
  }

  if (elDeckZoomSlider) {
    elDeckZoomSlider.addEventListener('input', function () {
      state.pendingDeckImageZoom = parseFloat(elDeckZoomSlider.value) || 1;
      syncDeckCropUi();
    });
  }
  if (elDeckPanXSlider) {
    elDeckPanXSlider.addEventListener('input', function () {
      state.pendingDeckImageOffsetX = parseInt(elDeckPanXSlider.value, 10) || 0;
      syncDeckCropUi();
    });
  }
  if (elDeckPanYSlider) {
    elDeckPanYSlider.addEventListener('input', function () {
      state.pendingDeckImageOffsetY = parseInt(elDeckPanYSlider.value, 10) || 0;
      syncDeckCropUi();
    });
  }
  if (elDeckCropResetBtn) {
    elDeckCropResetBtn.addEventListener('click', function () {
      state.pendingDeckImageZoom = 1;
      state.pendingDeckImageOffsetX = 0;
      state.pendingDeckImageOffsetY = 0;
      syncDeckCropUi();
    });
  }
  if (elDeckFitBtn) {
    elDeckFitBtn.addEventListener('click', function () {
      state.pendingDeckImageFit = state.pendingDeckImageFit === 'contain' ? 'cover' : 'contain';
      renderDeckLivePreview();
      syncDeckCropUi();
    });
  }

  if (elDeckCreateForm) {
    elDeckCreateForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = elDeckNameInput ? elDeckNameInput.value.trim() : '';
      if (!name) return;
      var folder = elDeckFolderInput ? elDeckFolderInput.value.trim() : '';
      var existingDeck = state.editingDeckId ? getDeckById(state.editingDeckId) : null;
      if (existingDeck) {
        existingDeck.name = name.slice(0, 36);
        existingDeck.color = state.newDeckColor || '#CD1719';
        existingDeck.folderPath = folder;
        existingDeck.imageData = state.pendingDeckImageData || null;
        existingDeck.imageFit = state.pendingDeckImageFit || 'cover';
        existingDeck.imageZoom = state.pendingDeckImageZoom || 1;
        existingDeck.imageOffsetX = state.pendingDeckImageOffsetX || 0;
        existingDeck.imageOffsetY = state.pendingDeckImageOffsetY || 0;
        saveDecks();
        populateDeckSelects();
        renderDeckManagerList();
        renderGrid();
        closeDeckModal();
        showToast('✓ Projekt-Deck „' + existingDeck.name + '“ gespeichert!', true);
        return;
      }
      var newDeck = {
        id: 'deck-' + Date.now(),
        name: name.slice(0, 36),
        color: state.newDeckColor || '#CD1719',
        folderPath: folder,
        imageData: state.pendingDeckImageData || null,
        imageFit: state.pendingDeckImageFit || 'cover',
        imageZoom: state.pendingDeckImageZoom || 1,
        imageOffsetX: state.pendingDeckImageOffsetX || 0,
        imageOffsetY: state.pendingDeckImageOffsetY || 0
      };
      state.decks.push(newDeck);
      state.activeDeckId = newDeck.id;
      ensureDeckVisibleInBar(newDeck.id);
      saveDecks();
      populateDeckSelects();
      renderDeckManagerList();
      renderGrid();
      if (elDeckNameInput) elDeckNameInput.value = '';
      if (elDeckFolderInput) elDeckFolderInput.value = '';
      syncOpenFolderBtnState(elDeckFolderInput, elDeckCopyFolderBtn);
      setDeckCropDrawerOpen(false);
      setPendingDeckImage(null);
      closeDeckModal();
      showToast('✦ Projekt-Deck „' + newDeck.name + '“ angelegt!', true);
    });
  }

  if (elForgeDeckSelect) {
    elForgeDeckSelect.addEventListener('change', function () {
      var deck = getDeckById(elForgeDeckSelect.value);
      var nextFolder = deck ? (deck.folderPath || '') : '';
      if (elInputFolder) {
        var cur = elInputFolder.value.trim();
        if (!cur || cur === lastAutoDeckFolder) {
          elInputFolder.value = nextFolder;
          lastAutoDeckFolder = nextFolder;
          syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);
        }
      }
    });
  }

  function setCreateMenuOpen(open) {
    if (!elDockCreatePopover) return;
    elDockCreatePopover.hidden = !open;
    if (elForgeToggleBtn) {
      elForgeToggleBtn.classList.toggle('is-active', !!open || state.forgeOpen);
      elForgeToggleBtn.setAttribute('aria-expanded', String(!!open));
    }
  }

  function setForgeOpen(open, immediate) {
    if (open && !state.editingTaskId) {
      if (dualCreateMode) {
        setDualCreateActive('card');
      } else {
        openDualCreate('card');
      }
      return;
    }
    if (!open && dualCreateMode) {
      closeDualCreate(immediate);
      return;
    }
    if (forgeLeaveTimer) {
      clearTimeout(forgeLeaveTimer);
      forgeLeaveTimer = null;
    }
    state.forgeOpen = !!open;
    if (state.forgeOpen) setCreateMenuOpen(false);
    if (elForgeToggleBtn) {
      var menuOpen = !!(elDockCreatePopover && !elDockCreatePopover.hidden);
      elForgeToggleBtn.classList.toggle('is-active', state.forgeOpen || menuOpen);
      elForgeToggleBtn.setAttribute('aria-expanded', String(menuOpen));
      elForgeToggleBtn.title = state.forgeOpen
        ? 'Booster-Schmiede schließen'
        : 'Neu erstellen (Karte oder Deck)';
    }
    if (!elForgeSection) return;
    elForgeSection.classList.toggle('is-editing-task', !!state.editingTaskId);
    if (state.forgeOpen) {
      elForgeSection.classList.remove('is-leaving');
      elForgeSection.hidden = false;
      if (elForgeDeckSelect && !state.editingTaskId) {
        var targetDeckId = state.activeDeckId === 'unassigned'
          ? ''
          : (state.activeDeckId !== 'all' ? state.activeDeckId : getDefaultDeckId());
        elForgeDeckSelect.value = targetDeckId;
        var activeDeck = getDeckById(targetDeckId);
        if (elInputFolder && !elInputFolder.value.trim() && activeDeck && activeDeck.folderPath) {
          elInputFolder.value = activeDeck.folderPath;
          lastAutoDeckFolder = activeDeck.folderPath;
        }
        syncOpenFolderBtnState(elInputFolder, elForgeOpenFolderBtn);
      }
      syncForgeCropUi();
      setForgeDrawerOpen(false);
      applyProportionalCardScale(elForgePreviewSlot);
      if (elInputTitle) {
        setTimeout(function () { elInputTitle.focus(); }, 120);
      }
      return;
    }
    setForgeDrawerOpen(false);
    if (elForgeSection.hidden) {
      if (state.editingTaskId) resetForgeForm();
      return;
    }
    if (immediate === true) {
      elForgeSection.classList.remove('is-leaving');
      elForgeSection.hidden = true;
      if (state.editingTaskId) resetForgeForm();
      return;
    }
    if (elForgeSection.classList.contains('is-leaving')) return;
    elForgeSection.classList.add('is-leaving');
    forgeLeaveTimer = setTimeout(function () {
      elForgeSection.classList.remove('is-leaving');
      elForgeSection.hidden = true;
      forgeLeaveTimer = null;
      if (state.editingTaskId) resetForgeForm();
    }, 310);
  }

  if (elForgeDrawerToggleBtn) {
    elForgeDrawerToggleBtn.addEventListener('click', function () {
      var isOpen = !!(elForgeModalStage && elForgeModalStage.classList.contains('is-crop-open'));
      setForgeDrawerOpen(!isOpen);
    });
  }
  if (elForgePreviewSlot) {
    elForgePreviewSlot.title = 'Klicken zum Anpassen (Coverbild & Unterpunkte)';
    elForgePreviewSlot.addEventListener('click', function () {
      var isOpen = !!(elForgeModalStage && elForgeModalStage.classList.contains('is-crop-open'));
      setForgeDrawerOpen(!isOpen);
    });
  }
  if (elForgeDrawerCloseBtn) {
    elForgeDrawerCloseBtn.addEventListener('click', function () { setForgeDrawerOpen(false); });
  }
  if (elForgeClearImgDrawerBtn) {
    elForgeClearImgDrawerBtn.addEventListener('click', function () { setPendingImage(null, null); });
  }

  if (elBagEdgeBtn) {
    elBagEdgeBtn.addEventListener('click', function () {
      if (isBagOpen()) closeItemsModal();
      else openItemsModal();
    });
  }
  if (elBagVariantBtn) {
    elBagVariantBtn.addEventListener('click', function () {
      state.bagVariant = (state.bagVariant % 3) + 1;
      try { localStorage.setItem('poketask_bag_variant_v1', String(state.bagVariant)); } catch (e) {}
      syncBagButtonUi();
      showToast('🎒 Beutel-Icon: Version ' + state.bagVariant, false);
    });
  }
  if (elBagToggleBtn) {
    elBagToggleBtn.addEventListener('click', function () {
      state.bagEnabled = !(state.bagEnabled !== false);
      try {
        localStorage.setItem('poketask_bag_enabled_v1', state.bagEnabled ? '1' : '0');
      } catch (e) {}
      if (!state.bagEnabled && isBagOpen()) {
        closeItemsModal();
      }
      syncBagButtonUi();
    });
  }
  if (elCardColorModeBtn) {
    elCardColorModeBtn.addEventListener('click', function () {
      if (state.cardColorMode === 'skb') return;
      state.cardColorMode = 'skb';
      state.deckAccentUi = false;
      try {
        localStorage.setItem(CARD_COLOR_MODE_KEY, state.cardColorMode);
        localStorage.setItem(DECK_ACCENT_KEY, '0');
      } catch (e) {}
      syncCardColorModeUi();
      syncDeckAccentModeUi();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elDeckLayoutModeBtn) {
    elDeckLayoutModeBtn.addEventListener('click', function () {
      state.deckLayoutMode = state.deckLayoutMode === 'symmetric' ? 'default' : 'symmetric';
      try {
        localStorage.setItem(DECK_LAYOUT_MODE_KEY, state.deckLayoutMode);
      } catch (e) {}
      syncDeckLayoutModeUi();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elDockPositionBtn) {
    elDockPositionBtn.addEventListener('click', function () {
      state.dockPosition = state.dockPosition === 'left' ? 'bottom' : 'left';
      try {
        localStorage.setItem(DOCK_POSITION_KEY, state.dockPosition);
      } catch (e) {}
      syncDockPositionUi();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elUiScaleBtn) {
    elUiScaleBtn.addEventListener('click', function () {
      var cur = Math.max(80, Math.min(120, Math.round((Number(state.uiScale) || 100) / 10) * 10));
      state.uiScale = cur >= 120 ? 80 : (cur + 10);
      try {
        localStorage.setItem(UI_SCALE_KEY, String(state.uiScale));
      } catch (e) {}
      syncUiScaleUi();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elDeckAccentModeBtn) {
    elDeckAccentModeBtn.addEventListener('click', function () {
      if (state.cardColorMode !== 'skb' && state.deckAccentUi) return;
      state.cardColorMode = 'category';
      state.deckAccentUi = true;
      try {
        localStorage.setItem(CARD_COLOR_MODE_KEY, state.cardColorMode);
        localStorage.setItem(DECK_ACCENT_KEY, '1');
      } catch (e) {}
      syncCardColorModeUi();
      syncDeckAccentModeUi();
      if (!isDemoPreviewMode && window.BreuerCloud) {
        window.BreuerCloud.schedulePush();
      }
    });
  }
  if (elForgeToggleBtn) {
    elForgeToggleBtn.addEventListener('click', function () {
      setCreateMenuOpen(false);
      if (dualCreateMode || state.forgeOpen) {
        setForgeOpen(false);
        return;
      }
      if (state.editingTaskId) resetForgeForm();
      openDualCreate('card');
    });
  }
  if (elDeckModalStage) {
    elDeckModalStage.addEventListener('click', function (ev) {
      if (dualCreateMode === 'card') {
        ev.preventDefault();
        ev.stopPropagation();
        var side = elDeckModalStage.getAttribute('data-dual-side');
        switchDualCreate('deck', side === 'left' ? -1 : 1);
      }
    }, true);
  }
  if (elForgeModalStage) {
    elForgeModalStage.addEventListener('click', function (ev) {
      if (dualCreateMode === 'deck') {
        ev.preventDefault();
        ev.stopPropagation();
        var side = elForgeModalStage.getAttribute('data-dual-side');
        switchDualCreate('card', side === 'left' ? -1 : 1);
      }
    }, true);
  }
  [elDualMirrorA, elDualMirrorB].forEach(function (mirrorStage) {
    if (!mirrorStage) return;
    mirrorStage.addEventListener('click', function (ev) {
      if (!dualCreateMode) return;
      var side = mirrorStage.getAttribute('data-dual-side');
      if (side !== 'left' && side !== 'right') return;
      ev.preventDefault();
      ev.stopPropagation();
      switchDualCreate(dualCreateMode === 'card' ? 'deck' : 'card', side === 'left' ? -1 : 1);
    }, true);
  });
  if (elMobileSwitchToDeckBtn) {
    elMobileSwitchToDeckBtn.addEventListener('click', function () {
      switchDualCreate('deck', 1);
    });
  }
  if (elMobileSwitchToCardBtn) {
    elMobileSwitchToCardBtn.addEventListener('click', function () {
      switchDualCreate('card', -1);
    });
  }
  var dualCreateWheelLockUntil = 0;
  window.addEventListener('wheel', function (ev) {
    if (!dualCreateMode) return;
    var scrollInner = ev.target && ev.target.closest
      ? ev.target.closest('.deck-manager-list, .forge-subtasks-list, textarea, select')
      : null;
    if (scrollInner && scrollInner.scrollHeight > scrollInner.clientHeight + 2) {
      return;
    }
    ev.preventDefault();
    var delta = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
    if (Math.abs(delta) < 12) return;
    var now = Date.now();
    if (now < dualCreateWheelLockUntil) return;
    dualCreateWheelLockUntil = now + 480;
    switchDualCreate(dualCreateMode === 'card' ? 'deck' : 'card', delta > 0 ? 1 : -1);
  }, { passive: false });
  if (elCreateCardBtn) {
    elCreateCardBtn.addEventListener('click', function () {
      setCreateMenuOpen(false);
      if (state.editingTaskId) resetForgeForm();
      setForgeOpen(true);
    });
  }
  if (elCreateDeckBtn) {
    elCreateDeckBtn.addEventListener('click', function () {
      setCreateMenuOpen(false);
      openDeckModal(null);
    });
  }
  document.addEventListener('click', function (ev) {
    if (elDockCreatePopover && !elDockCreatePopover.hidden && !ev.target.closest('.skb-dock-create')) {
      setCreateMenuOpen(false);
    }
  });
  if (elForgeBackdrop) {
    elForgeBackdrop.addEventListener('click', function () { setForgeOpen(false); });
  }
  if (elForgeClose) {
    elForgeClose.addEventListener('click', function () { setForgeOpen(false); });
  }
  if (elItemsBackdrop) elItemsBackdrop.addEventListener('click', closeItemsModal);
  if (elItemsClose) elItemsClose.addEventListener('click', closeItemsModal);
  if (elBagPrevPocket) elBagPrevPocket.addEventListener('click', function () { stepBagPocket(-1); });
  if (elBagNextPocket) elBagNextPocket.addEventListener('click', function () { stepBagPocket(1); });
  if (elBagPocketTabs) {
    elBagPocketTabs.querySelectorAll('.bag-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchBagPocket(btn.getAttribute('data-pocket'));
      });
    });
  }
  if (elBagPreviewCardBtn) {
    elBagPreviewCardBtn.addEventListener('click', function () {
      closeItemsModal();
      openEnergyShowcase();
    });
  }
  if (elEnergyPopOverlay) {
    elEnergyPopOverlay.addEventListener('click', function () { hideEnergyCardPop(false); });
  }

  function handleBottleClick(idx) {
    if (!state.account) return;
    var res = Progression.markBottleEmpty(state.account, idx);
    if (!res) return;
    updateHydrationUi();
    updateHeaderStats();
    renderGrid();
    if (isBagOpen()) renderItemsModal();
    var titleMsg = '+' + res.xpGain + ' XP';
    var noteMsg = res.doneCount === 3
      ? 'Stark! Alle 3 Tages-Flaschen geleert – ausreichend Wasser hält deinen Kopf klar, stärkt deine Konzentration und verhindert das Nachmittagstief. Dafür gibt’s den vollen Tagesbonus!'
      : 'Regelmäßig zu trinken ist extrem wichtig: Schon leichter Flüssigkeitsmangel senkt Fokus und Energie. Dein Trink-Balken steigt um +35 % und du bekommst dafür direkt Extra-Punkte auf dein Konto.';
    triggerEnergyCardPop(titleMsg, noteMsg);
    if (res.xpResult && res.xpResult.leveledUp) {
      burstSparkles();
      showToast('🎉 Level Up! Lv. ' + res.xpResult.newLevel + ' — +1 Bonus-Booster freigeschaltet!', true);
    }
  }

  if (elDockBottleBtn) {
    elDockBottleBtn.addEventListener('click', function () {
      if (!state.account) return;
      var drunk = Array.isArray(state.account.bottlesDrunk) ? state.account.bottlesDrunk : [false, false, false];
      var nextIdx = drunk.indexOf(false);
      if (nextIdx === -1) {
        showToast('💧 Alle 3 Tages-Flaschen heute bereits geleert!', false);
        return;
      }
      handleBottleClick(nextIdx);
    });
  }

  if (elHydrationBottles) {
    elHydrationBottles.querySelectorAll('.bottle-slot-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleBottleClick(parseInt(btn.getAttribute('data-bottle-idx'), 10));
      });
    });
  }
  if (elBagActionBtn) {
    elBagActionBtn.addEventListener('click', function () {
      if (elBagActionBtn.dataset.emptyGoto) {
        switchBagPocket(elBagActionBtn.dataset.emptyGoto);
        return;
      }
      var rows = getBagRowsForPocket(state.bagPocket);
      var row = rows.find(function (r) { return r.key === state.selectedBagKey; });
      if (!row || !row.canUse) return;
      if (row.kind === 'booster') {
        openBoosterModal();
      } else if (row.kind === 'energy' && row.firstEnergy) {
        var res = Progression.playWaterEnergy(state.account, row.firstEnergy.id);
        if (res) {
          updateHydrationUi();
          updateHeaderStats();
          renderGrid();
          burstSparkles(elHydrationWidget || elBagActionBtn);
          showToast('💧 Kastell Wasser getrunken! Trink-Balken 100% · +15 XP', false);
          if (res.leveledUp) {
            burstSparkles();
            showToast('🎉 Level Up! Lv. ' + res.newLevel + ' — +1 Bonus-Booster freigeschaltet!', true);
          }
          renderItemsModal();
        }
      } else if (row.kind === 'item' && row.firstItem) {
        playItem(row.firstItem);
      }
    });
  }
  function isPointOverDiscard(clientX, clientY) {
    if (!elDiscardDock) return false;
    var r = elDiscardDock.getBoundingClientRect();
    var pad = 16;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  }

  function handleCardDropOnDiscard(kind, id) {
    if (!elDiscardDock) return;
    elDiscardDock.classList.remove('is-drop-pulse');
    void elDiscardDock.offsetWidth;
    elDiscardDock.classList.add('is-drop-pulse');
    setTimeout(function () {
      if (elDiscardDock) elDiscardDock.classList.remove('is-drop-pulse');
    }, 420);

    if (kind === 'task') {
      if (state.filterStatus === 'done') {
        var restoreTask = state.tasks.find(function (t) { return t.id === id; });
        if (restoreTask && restoreTask.status === 'done') {
          restoreTask.status = 'open';
          saveState();
          renderGrid();
        }
      } else {
        var dropTask = state.tasks.find(function (t) { return t.id === id; });
        if (dropTask && dropTask.status === 'open') {
          if (state.stagedDiscardIds.indexOf(id) === -1) {
            state.stagedDiscardIds.push(id);
            saveState();
          }
          renderGrid();
        }
      }
    } else if (kind === 'energy' && isEnergyIdInAccount(id)) {
      if (state.stagedDiscardIds.indexOf(id) === -1) {
        state.stagedDiscardIds.push(id);
        saveState();
      }
      renderGrid();
    }
  }

  function switchSortToManualFromCurrentOrder(includeId) {
    if (state.sortBy === 'manual') return;
    var orderedNow = getOrderedGridItems(getVisibleTasksForGrid(includeId), getVisibleEnergiesForGrid(includeId));
    var currentIds = orderedNow.map(function (it) { return it.id; });
    var baseOrder = Array.isArray(state.gridOrder) ? state.gridOrder.slice() : [];
    currentIds.forEach(function (id) {
      if (baseOrder.indexOf(id) === -1) baseOrder.push(id);
    });
    var curSet = {};
    currentIds.forEach(function (id) { curSet[id] = true; });
    var slots = [];
    baseOrder.forEach(function (id, idx) {
      if (curSet[id]) slots.push(idx);
    });
    for (var i = 0; i < slots.length && i < currentIds.length; i++) {
      baseOrder[slots[i]] = currentIds[i];
    }
    state.gridOrder = baseOrder;
    state.sortBy = 'manual';
    if (elCardSortSelect) elCardSortSelect.value = 'manual';
    syncSortDropdownUi();
    try {
      localStorage.setItem(SORT_STORAGE_KEY, 'manual');
    } catch (e) {}
  }

  function handleCardDropOnSlot(dragId, targetId) {
    switchSortToManualFromCurrentOrder(dragId);
    var curItems = getOrderedGridItems(getVisibleTasksForGrid(dragId), getVisibleEnergiesForGrid(dragId));
    if (!Array.isArray(state.gridOrder)) state.gridOrder = [];
    curItems.forEach(function (it) {
      if (state.gridOrder.indexOf(it.id) === -1) state.gridOrder.push(it.id);
    });

    var dragIdx = state.gridOrder.indexOf(dragId);
    if (dragIdx === -1) {
      state.gridOrder.push(dragId);
      dragIdx = state.gridOrder.length - 1;
    }

    if (targetId) {
      if (targetId === dragId) return;
      var targetIdxBefore = state.gridOrder.indexOf(targetId);
      if (targetIdxBefore === -1) return;
      state.gridOrder.splice(dragIdx, 1);
      var targetIdxAfter = state.gridOrder.indexOf(targetId);
      var insertIdx = dragIdx < targetIdxBefore ? targetIdxAfter + 1 : targetIdxAfter;
      state.gridOrder.splice(insertIdx, 0, dragId);
    } else {
      var visibleOtherIds = curItems.map(function (it) { return it.id; }).filter(function (id) { return id !== dragId; });
      state.gridOrder.splice(dragIdx, 1);
      if (visibleOtherIds.length > 0) {
        var lastVisibleId = visibleOtherIds[visibleOtherIds.length - 1];
        var lastIdx = state.gridOrder.indexOf(lastVisibleId);
        if (lastIdx !== -1) {
          state.gridOrder.splice(lastIdx + 1, 0, dragId);
        } else {
          state.gridOrder.push(dragId);
        }
      } else {
        state.gridOrder.push(dragId);
      }
    }

    var inOrderSet = {};
    var orderRank = {};
    state.gridOrder.forEach(function (gid, idx) {
      inOrderSet[gid] = true;
      orderRank[gid] = idx;
    });
    var taskSlots = [];
    var orderedTasks = [];
    state.tasks.forEach(function (t, idx) {
      if (inOrderSet[t.id]) {
        taskSlots.push(idx);
        orderedTasks.push(t);
      }
    });
    orderedTasks.sort(function (a, b) { return orderRank[a.id] - orderRank[b.id]; });
    for (var ti = 0; ti < taskSlots.length; ti++) {
      state.tasks[taskSlots[ti]] = orderedTasks[ti];
    }

    saveState();
    renderGrid();
  }

  function handleCardDropOnDeck(taskId, targetDeckId) {
    var task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task || !targetDeckId || targetDeckId === 'all' || task.deckId === targetDeckId) return;
    if (!getDeckById(targetDeckId)) return;

    task.deckId = targetDeckId;
    saveState();
    renderGrid();

    if (elProjectDeckList) {
      var targetBox = elProjectDeckList.querySelector('.deckbox-card[data-deck-id="' + targetDeckId + '"]');
      if (targetBox) {
        targetBox.classList.remove('is-drop-pulse');
        void targetBox.offsetWidth;
        targetBox.classList.add('is-drop-pulse');
        setTimeout(function () {
          if (targetBox) targetBox.classList.remove('is-drop-pulse');
        }, 420);
      }
    }
  }

  var isMobileCardDragging = false;
  window.addEventListener('touchmove', function (ev) {
    if (isMobileCardDragging) ev.preventDefault();
  }, { passive: false });

  function attachCardPointerDrag(cardEl, kind, id) {
    cardEl.addEventListener('dragstart', function (e) { e.preventDefault(); });
    cardEl.addEventListener('contextmenu', function (e) {
      if (isMobileDeckViewport()) e.preventDefault();
    });

    cardEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('.move-check-btn')) return;
      var rect = cardEl.getBoundingClientRect();
      var startX = e.clientX;
      var startY = e.clientY;
      var lastX = startX;
      var lastY = startY;
      var grabOffsetX = startX - rect.left;
      var grabOffsetY = startY - rect.top;
      var slotEl = cardEl.closest('.card-slot');
      var isTouch = (e.pointerType === 'touch');

      var cardHoldTimer = null;
      var dragging = false;
      var ended = false;
      var floatingEl = null;
      var tiltEl = null;
      var cachedSlots = [];
      var cachedDecks = [];
      var overDiscard = false;
      var overDeckEl = null;
      var overDeckId = null;
      var overSlotEl = null;
      var overSlotTaskId = null;
      var overEmptySlot = false;

      function spawnFloating() {
        dragging = true;
        state.suppressNextClick = true;
        cardEl.classList.remove('interacting');
        if (slotEl) slotEl.classList.add('is-drag-source');
        document.body.classList.add('is-dragging-card');

        var sx = window.scrollX || 0;
        var sy = window.scrollY || 0;

        if (elGrid) {
          elGrid.querySelectorAll('.card-slot[data-slot-id], .card-slot[data-slot-empty="1"]').forEach(function (sEl) {
            if (sEl === slotEl) return;
            var r = sEl.getBoundingClientRect();
            cachedSlots.push({
              el: sEl,
              taskId: sEl.getAttribute('data-slot-id') || null,
              isEmpty: sEl.getAttribute('data-slot-empty') === '1',
              left: r.left + sx,
              top: r.top + sy,
              right: r.right + sx,
              bottom: r.bottom + sy
            });
          });
        }

        if (kind === 'task') {
          var dragTask = state.tasks.find(function (t) { return t.id === id; });
          var currentDeckId = dragTask ? dragTask.deckId : null;

          if (elProjectDeckList) {
            elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]').forEach(function (dEl) {
              var dId = dEl.getAttribute('data-deck-id');
              if (!dId || dId === 'all' || dId === currentDeckId) return;
              var r = dEl.getBoundingClientRect();
              cachedDecks.push({
                el: dEl,
                deckId: dId,
                left: r.left + sx - 8,
                top: r.top + sy - 8,
                right: r.right + sx + 8,
                bottom: r.bottom + sy + 8
              });
            });
          }
        }

        floatingEl = document.createElement('div');
        floatingEl.className = 'floating-drag-card';
        floatingEl.style.width = rect.width + 'px';
        floatingEl.style.height = rect.height + 'px';
        floatingEl.innerHTML =
          '<div class="floating-drag-tilt">' +
            '<div class="floating-drag-flipper">' +
              '<div class="floating-drag-front">' + cardEl.outerHTML + '</div>' +
              '<div class="floating-drag-back">' +
                '<div class="card-frame discard-back-frame">' +
                  '<div class="card-inner discard-back-inner">' +
                    '<img class="discard-back-img" src="assets/card-back.png" alt="Kartenrückseite" />' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(floatingEl);
        tiltEl = floatingEl.querySelector('.floating-drag-tilt');
      }

      function moveCardDrag(cx, cy) {
        if (!floatingEl) return;
        var nx = cx - grabOffsetX;
        var ny = cy - grabOffsetY;
        floatingEl.style.transform = 'translate3d(' + nx + 'px, ' + ny + 'px, 0)';

        var docX = cx + (window.scrollX || 0);
        var docY = cy + (window.scrollY || 0);

        var nextOverDiscard = isPointOverDiscard(cx, cy);
        var nextDeckHit = null;
        var nextSlotHit = null;

        if (kind === 'task' && !nextOverDiscard) {
          for (var di = 0; di < cachedDecks.length; di++) {
            var dc = cachedDecks[di];
            if (docX >= dc.left && docX <= dc.right && docY >= dc.top && docY <= dc.bottom) {
              nextDeckHit = dc;
              break;
            }
          }
          if (!nextDeckHit) {
            for (var si = 0; si < cachedSlots.length; si++) {
              var sc = cachedSlots[si];
              if (docX >= sc.left && docX <= sc.right && docY >= sc.top && docY <= sc.bottom) {
                nextSlotHit = sc;
                break;
              }
            }
          }
        }

        var nextDeckEl = nextDeckHit ? nextDeckHit.el : null;
        if (nextDeckEl !== overDeckEl) {
          if (overDeckEl) overDeckEl.classList.remove('is-drag-over');
          if (nextDeckEl) nextDeckEl.classList.add('is-drag-over');
          overDeckEl = nextDeckEl;
          overDeckId = nextDeckHit ? nextDeckHit.deckId : null;
        }

        var nextSlotEl = nextSlotHit ? nextSlotHit.el : null;
        if (nextSlotEl !== overSlotEl) {
          if (overSlotEl) overSlotEl.classList.remove('is-drop-target');
          if (nextSlotEl) nextSlotEl.classList.add('is-drop-target');
          overSlotEl = nextSlotEl;
          overSlotTaskId = nextSlotHit ? nextSlotHit.taskId : null;
          overEmptySlot = nextSlotHit ? nextSlotHit.isEmpty : false;
        }

        overDiscard = nextOverDiscard;
        floatingEl.classList.toggle('is-over-discard', overDiscard);
        floatingEl.classList.toggle('is-over-deck', !!overDeckId);
        if (elDiscardDock) elDiscardDock.classList.toggle('is-drag-over', overDiscard);

        var vx = cx - lastX;
        lastX = cx;
        lastY = cy;
        var tiltDeg = clamp(vx * 0.45, -10, 10);
        if (tiltEl) {
          var dragScale = overDeckId ? 0.72 : 1.05;
          tiltEl.style.transform = 'scale(' + dragScale + ') rotateZ(' + tiltDeg.toFixed(2) + 'deg)';
        }
      }

      function onMove(ev) {
        var cx = ev.clientX;
        var cy = ev.clientY;
        lastX = cx;
        lastY = cy;
        var dx = cx - startX;
        var dy = cy - startY;
        if (!dragging) {
          if (isTouch) {
            if (Math.hypot(dx, dy) > 8) {
              cleanup(false);
            }
            return;
          }
          if (Math.hypot(dx, dy) < 8) return;
          spawnFloating();
        }
        moveCardDrag(cx, cy);
      }

      function onTouchMove(ev) {
        if (!ev.touches || !ev.touches[0]) return;
        var cx = ev.touches[0].clientX;
        var cy = ev.touches[0].clientY;
        lastX = cx;
        lastY = cy;
        if (!dragging) {
          if (Math.hypot(cx - startX, cy - startY) > 8) {
            cleanup(false);
          }
          return;
        }
        moveCardDrag(cx, cy);
      }

      function onTouchEnd(ev) {
        if (dragging && ev.changedTouches && ev.changedTouches[0]) {
          moveCardDrag(ev.changedTouches[0].clientX, ev.changedTouches[0].clientY);
        }
        cleanup(true);
      }

      function onTouchCancel() {
        cleanup(false);
      }

      function cleanup(shouldDrop) {
        if (ended) return;
        ended = true;
        if (cardHoldTimer) {
          clearTimeout(cardHoldTimer);
          cardHoldTimer = null;
        }
        isMobileCardDragging = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (isTouch) {
          window.removeEventListener('touchmove', onTouchMove);
          window.removeEventListener('touchend', onTouchEnd);
          window.removeEventListener('touchcancel', onTouchCancel);
        }
        if (slotEl) slotEl.classList.remove('is-drag-source');
        document.body.classList.remove('is-dragging-card');
        if (overDeckEl) overDeckEl.classList.remove('is-drag-over');
        if (overSlotEl) overSlotEl.classList.remove('is-drop-target');
        if (elDiscardDock) elDiscardDock.classList.remove('is-drag-over');
        if (floatingEl && floatingEl.parentNode) {
          floatingEl.parentNode.removeChild(floatingEl);
        }
        if (shouldDrop && dragging) {
          if (overDiscard) {
            handleCardDropOnDiscard(kind, id);
          } else if (kind === 'task' && overDeckId) {
            handleCardDropOnDeck(id, overDeckId);
          } else if ((kind === 'task' || kind === 'energy') && (overSlotTaskId || overEmptySlot)) {
            handleCardDropOnSlot(id, overEmptySlot ? null : overSlotTaskId);
          }
        }
        if (dragging) {
          setTimeout(function () { state.suppressNextClick = false; }, 50);
        }
      }

      function onUp() { cleanup(true); }
      function onCancel() {
        if (isTouch && dragging) return;
        cleanup(false);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (isTouch) {
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd, { passive: true });
        window.addEventListener('touchcancel', onTouchCancel, { passive: true });
        cardHoldTimer = setTimeout(function () {
          cardHoldTimer = null;
          if (ended) return;
          isMobileCardDragging = true;
          if (navigator.vibrate) {
            try { navigator.vibrate(18); } catch (_) {}
          }
          spawnFloating();
          moveCardDrag(lastX, lastY);
        }, 300);
      }
    });
  }

  function attachDiscardPileUnstageDrag() {
    if (!elDiscardBtn) return;
    elDiscardBtn.addEventListener('dragstart', function (e) { e.preventDefault(); });
    elDiscardBtn.addEventListener('contextmenu', function (e) {
      if (isMobileDeckViewport()) e.preventDefault();
    });
    elDiscardBtn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || state.filterStatus === 'done') return;
      if (!state.stagedDiscardIds || state.stagedDiscardIds.length === 0) return;

      var startX = e.clientX;
      var startY = e.clientY;
      var lastX = startX;
      var lastY = startY;
      var isTouch = (e.pointerType === 'touch');
      var unstageHoldTimer = null;
      var dragging = false;
      var ended = false;
      var floatingEl = null;
      var tiltEl = null;
      var topId = null;
      var topTask = null;
      var topIsEnergy = false;
      var cardW = 0;
      var cardH = 0;
      var cachedSlots = [];
      var cachedDecks = [];
      var overDiscard = true;
      var overDeckEl = null;
      var overDeckId = null;
      var overSlotEl = null;
      var overSlotTaskId = null;
      var overEmptySlot = false;

      function spawnFloating() {
        topId = state.stagedDiscardIds[state.stagedDiscardIds.length - 1];
        topTask = state.tasks.find(function (t) { return t.id === topId; });
        topIsEnergy = !topTask && isEnergyIdInAccount(topId);
        if (!topTask && !topIsEnergy) return false;

        dragging = true;
        state.suppressNextClick = true;
        document.body.classList.add('is-dragging-card');

        var sampleCard = elGrid ? elGrid.querySelector('.poke-card') : null;
        var baseRect = sampleCard ? sampleCard.getBoundingClientRect() : elDiscardBtn.getBoundingClientRect();
        cardW = baseRect.width || 220;
        cardH = baseRect.height || 306;

        var sx = window.scrollX || 0;
        var sy = window.scrollY || 0;
        var currentDeckId = topTask ? (topTask.deckId || null) : null;

        if (elGrid) {
          elGrid.querySelectorAll('.card-slot[data-slot-id], .card-slot[data-slot-empty="1"]').forEach(function (sEl) {
            var r = sEl.getBoundingClientRect();
            cachedSlots.push({
              el: sEl,
              taskId: sEl.getAttribute('data-slot-id') || null,
              isEmpty: sEl.getAttribute('data-slot-empty') === '1',
              left: r.left + sx,
              top: r.top + sy,
              right: r.right + sx,
              bottom: r.bottom + sy
            });
          });
        }

        if (!topIsEnergy && elProjectDeckList) {
          elProjectDeckList.querySelectorAll('.deckbox-card[data-deck-id]').forEach(function (dEl) {
            var dId = dEl.getAttribute('data-deck-id');
            if (!dId || dId === 'all' || dId === currentDeckId) return;
            var r = dEl.getBoundingClientRect();
            cachedDecks.push({
              el: dEl,
              deckId: dId,
              left: r.left + sx - 8,
              top: r.top + sy - 8,
              right: r.right + sx + 8,
              bottom: r.bottom + sy + 8
            });
          });
        }

        floatingEl = document.createElement('div');
        floatingEl.className = 'floating-drag-card is-over-discard';
        floatingEl.style.width = cardW + 'px';
        floatingEl.style.height = cardH + 'px';
        var dragCardHtml = topIsEnergy ? buildWaterEnergyCardMarkup(topId) : buildCardMarkup(topTask);
        floatingEl.innerHTML =
          '<div class="floating-drag-tilt">' +
            '<div class="floating-drag-flipper">' +
              '<div class="floating-drag-front">' + dragCardHtml + '</div>' +
              '<div class="floating-drag-back">' +
                '<div class="card-frame discard-back-frame">' +
                  '<div class="card-inner discard-back-inner">' +
                    '<img class="discard-back-img" src="assets/card-back.png" alt="Kartenrückseite" />' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(floatingEl);
        syncCardScale(floatingEl.querySelector('.poke-card'));
        tiltEl = floatingEl.querySelector('.floating-drag-tilt');
        return true;
      }

      function moveUnstageDrag(cx, cy) {
        if (!floatingEl) return;
        var nx = cx - (cardW / 2);
        var ny = cy - (cardH / 2);
        floatingEl.style.transform = 'translate3d(' + nx + 'px, ' + ny + 'px, 0)';

        var docX = cx + (window.scrollX || 0);
        var docY = cy + (window.scrollY || 0);

        var nextOverDiscard = isPointOverDiscard(cx, cy);
        var nextDeckHit = null;
        var nextSlotHit = null;

        if (!nextOverDiscard) {
          for (var di = 0; di < cachedDecks.length; di++) {
            var dc = cachedDecks[di];
            if (docX >= dc.left && docX <= dc.right && docY >= dc.top && docY <= dc.bottom) {
              nextDeckHit = dc;
              break;
            }
          }
          if (!nextDeckHit) {
            for (var si = 0; si < cachedSlots.length; si++) {
              var sc = cachedSlots[si];
              if (docX >= sc.left && docX <= sc.right && docY >= sc.top && docY <= sc.bottom) {
                nextSlotHit = sc;
                break;
              }
            }
          }
        }

        var nextDeckEl = nextDeckHit ? nextDeckHit.el : null;
        if (nextDeckEl !== overDeckEl) {
          if (overDeckEl) overDeckEl.classList.remove('is-drag-over');
          if (nextDeckEl) nextDeckEl.classList.add('is-drag-over');
          overDeckEl = nextDeckEl;
          overDeckId = nextDeckHit ? nextDeckHit.deckId : null;
        }

        var nextSlotEl = nextSlotHit ? nextSlotHit.el : null;
        if (nextSlotEl !== overSlotEl) {
          if (overSlotEl) overSlotEl.classList.remove('is-drop-target');
          if (nextSlotEl) nextSlotEl.classList.add('is-drop-target');
          overSlotEl = nextSlotEl;
          overSlotTaskId = nextSlotHit ? nextSlotHit.taskId : null;
          overEmptySlot = nextSlotHit ? nextSlotHit.isEmpty : false;
        }

        overDiscard = nextOverDiscard;
        floatingEl.classList.toggle('is-over-discard', overDiscard);
        floatingEl.classList.toggle('is-over-deck', !!overDeckId);

        var vx = cx - lastX;
        lastX = cx;
        lastY = cy;
        var tiltDeg = clamp(vx * 0.45, -10, 10);
        if (tiltEl) {
          var dragScale = overDeckId ? 0.72 : 1.05;
          tiltEl.style.transform = 'scale(' + dragScale + ') rotateZ(' + tiltDeg.toFixed(2) + 'deg)';
        }
      }

      function onMove(ev) {
        var cx = ev.clientX;
        var cy = ev.clientY;
        lastX = cx;
        lastY = cy;
        var dx = cx - startX;
        var dy = cy - startY;
        if (!dragging) {
          if (isTouch) {
            if (Math.hypot(dx, dy) > 8) {
              cleanup(false);
            }
            return;
          }
          if (Math.hypot(dx, dy) < 8) return;
          if (!spawnFloating()) {
            cleanup(false);
            return;
          }
        }
        moveUnstageDrag(cx, cy);
      }

      function onTouchMove(ev) {
        if (!ev.touches || !ev.touches[0]) return;
        var cx = ev.touches[0].clientX;
        var cy = ev.touches[0].clientY;
        lastX = cx;
        lastY = cy;
        if (!dragging) {
          if (Math.hypot(cx - startX, cy - startY) > 8) {
            cleanup(false);
          }
          return;
        }
        moveUnstageDrag(cx, cy);
      }

      function onTouchEnd(ev) {
        if (dragging && ev.changedTouches && ev.changedTouches[0]) {
          moveUnstageDrag(ev.changedTouches[0].clientX, ev.changedTouches[0].clientY);
        }
        cleanup(true);
      }

      function onTouchCancel() {
        cleanup(false);
      }

      function cleanup(shouldDrop) {
        if (ended) return;
        ended = true;
        if (unstageHoldTimer) {
          clearTimeout(unstageHoldTimer);
          unstageHoldTimer = null;
        }
        isMobileCardDragging = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (isTouch) {
          window.removeEventListener('touchmove', onTouchMove);
          window.removeEventListener('touchend', onTouchEnd);
          window.removeEventListener('touchcancel', onTouchCancel);
        }
        document.body.classList.remove('is-dragging-card');
        if (overDeckEl) overDeckEl.classList.remove('is-drag-over');
        if (overSlotEl) overSlotEl.classList.remove('is-drop-target');
        if (floatingEl && floatingEl.parentNode) {
          floatingEl.parentNode.removeChild(floatingEl);
        }
        if (shouldDrop && dragging && !overDiscard && topId) {
          state.stagedDiscardIds = (state.stagedDiscardIds || []).filter(function (id) { return id !== topId; });
          if (!topIsEnergy && overDeckId) {
            handleCardDropOnDeck(topId, overDeckId);
          } else if (overSlotTaskId || overEmptySlot) {
            handleCardDropOnSlot(topId, overEmptySlot ? null : overSlotTaskId);
          } else {
            saveState();
            renderGrid();
          }
        }
        if (dragging) {
          setTimeout(function () { state.suppressNextClick = false; }, 50);
        }
      }

      function onUp() { cleanup(true); }
      function onCancel() {
        if (isTouch && dragging) return;
        cleanup(false);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (isTouch) {
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd, { passive: true });
        window.addEventListener('touchcancel', onTouchCancel, { passive: true });
        unstageHoldTimer = setTimeout(function () {
          unstageHoldTimer = null;
          if (ended) return;
          if (!spawnFloating()) {
            cleanup(false);
            return;
          }
          isMobileCardDragging = true;
          if (navigator.vibrate) {
            try { navigator.vibrate(18); } catch (_) {}
          }
          moveUnstageDrag(lastX, lastY);
        }, 300);
      }
    });
  }

  attachDiscardPileUnstageDrag();

  if (elDiscardBtn) {
    elDiscardBtn.addEventListener('click', function () {
      if (state.suppressNextClick) return;
      state.filterStatus = (state.filterStatus === 'done') ? 'open' : 'done';
      syncTabButtons();
      renderGrid();
    });
  }
  if (elCommitDiscardBtn) {
    elCommitDiscardBtn.addEventListener('click', function () {
      var ids = (state.stagedDiscardIds || []).slice();
      if (!ids.length) return;
      state.stagedDiscardIds = [];
      ids.forEach(function (taskId) {
        var task = state.tasks.find(function (t) { return t.id === taskId; });
        if (task && task.status === 'open') {
          completeTaskToBinder(task, elDiscardBtn, null, true);
        } else if (isEnergyIdInAccount(taskId)) {
          Progression.playWaterEnergy(state.account, taskId);
        }
      });
      updateHeaderStats();
      saveState();
      renderGrid();
    });
  }
  if (elItemTargetCancel) {
    elItemTargetCancel.addEventListener('click', function () {
      elItemTargetPicker.hidden = true;
      state.pendingTargetItemId = null;
    });
  }

  if (elEditModeBtn) {
    elEditModeBtn.addEventListener('click', function () {
      state.editMode = !state.editMode;
      syncEditModeUi();
      if (state.editMode && elModal && !elModal.hidden && state.selectedTaskId) {
        var editId = state.selectedTaskId;
        closeInspector(true);
        openForgeForEdit(editId);
      }
    });
  }

  function syncDiscardStickyTop() {
    if (!elDiscardDock) return;
    var dockH = elDiscardDock.offsetHeight || 300;
    var topPx = Math.max(24, Math.round((window.innerHeight - dockH) / 2));
    elDiscardDock.style.setProperty('--discard-sticky-top', topPx + 'px');
  }

  window.addEventListener('resize', function () {
    document.querySelectorAll('.poke-card').forEach(syncCardClipVars);
    syncAllCardScales();
    if (elModal && !elModal.hidden) applyProportionalCardScale(elModalSlot);
    if (elEnergyPopOverlay && !elEnergyPopOverlay.hidden) applyProportionalCardScale(elEnergyPopCardSlot);
    syncDiscardStickyTop();
  });

  if (typeof ResizeObserver !== 'undefined' && elGrid) {
    var gridScaleObserver = new ResizeObserver(function () {
      syncAllCardScales();
    });
    gridScaleObserver.observe(elGrid);
  }

  try {
    var savedBagVar = parseInt(localStorage.getItem('poketask_bag_variant_v1'), 10);
    if (savedBagVar >= 1 && savedBagVar <= 3) state.bagVariant = savedBagVar;
    state.bagEnabled = false;
    if (localStorage.getItem(CARD_COLOR_MODE_KEY) === 'skb') state.cardColorMode = 'skb';
    else state.cardColorMode = 'category';
    if (localStorage.getItem(DECK_LAYOUT_MODE_KEY) === 'default') state.deckLayoutMode = 'default';
    else state.deckLayoutMode = 'symmetric';
    state.dockPosition = localStorage.getItem(DOCK_POSITION_KEY) === 'left' ? 'left' : 'bottom';
    var savedUiScaleInit = parseInt(localStorage.getItem(UI_SCALE_KEY), 10);
    if (savedUiScaleInit >= 80 && savedUiScaleInit <= 120) state.uiScale = savedUiScaleInit;
    state.deckAccentUi = state.cardColorMode !== 'skb';
  } catch (e) {}
  try {
    var savedSort = localStorage.getItem(SORT_STORAGE_KEY);
    if (['manual', 'due', 'rarity', 'newest'].indexOf(savedSort) !== -1) {
      state.sortBy = savedSort;
    }
  } catch (e) {}
  if (elCardSortSelect) elCardSortSelect.value = state.sortBy;
  if (elAppVersionLabel) elAppVersionLabel.textContent = 'CueCards v' + APP_VERSION;

  state.account = Progression.loadAccount();
  loadDecks();
  populateDeckSelects();
  syncEditModeUi();
  syncBagButtonUi();
  syncCardColorModeUi();
  syncDeckAccentModeUi();
  syncDeckLayoutModeUi();
  syncDockPositionUi();
  syncUiScaleUi();
  syncSoundToggleUi();
  syncLastBackupMetaUi();
  loadState();
  initHistory();
  renderDeckStickerPile();
  renderProjectDeckBar();
  renderGrid();
  renderForgeSubtasks();
  syncEffortSliderUi(elOverride, elForgeRarityLabel);
  renderForgePreview();
  function formatCloudTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

  function updateCloudUiStatus(info) {
    var st = info || (window.BreuerCloud ? window.BreuerCloud.getStatus() : { mode: 'logged_out', username: '', lastSyncIso: '', error: '' });
    if (elCloudStatusDot) {
      elCloudStatusDot.classList.toggle('is-online', st.mode === 'ready');
      elCloudStatusDot.classList.toggle('is-syncing', st.mode === 'syncing');
      elCloudStatusDot.classList.toggle('is-error', st.mode === 'error' || st.mode === 'offline');
    }
    if (elCloudAuthBtn) {
      if (st.mode === 'ready') {
        elCloudAuthBtn.title = 'Angemeldet als ' + (st.username || 'Benutzer') + ' · Geräte-Sync aktiv';
      } else if (st.mode === 'syncing') {
        elCloudAuthBtn.title = 'Synchronisiere mit Cloud...';
      } else if (st.mode === 'offline') {
        elCloudAuthBtn.title = st.pendingChanges
          ? 'Offline · Änderungen für Cloud-Sync vorgemerkt'
          : 'Offline-Modus';
      } else if (st.mode === 'error') {
        elCloudAuthBtn.title = 'Sync-Fehler: ' + (st.error || 'Unbekannt');
      } else {
        elCloudAuthBtn.title = 'Anmelden für Geräte-Sync (PC & iPhone)';
      }
    }
    var loggedIn = st.mode === 'ready' || st.mode === 'syncing' || ((st.mode === 'error' || st.mode === 'offline') && !!st.username);
    if (elAccountCloudStatus) {
      if (st.mode === 'ready') {
        var tStr = formatCloudTime(st.lastSyncIso);
        elAccountCloudStatus.textContent = 'Angemeldet als @' + (st.username || 'Benutzer') + (tStr ? ' · Zuletzt gesynct ' + tStr : ' · Live-Sync aktiv');
      } else if (st.mode === 'syncing') {
        elAccountCloudStatus.textContent = (st.username ? '@' + st.username + ' · ' : '') + 'Synchronisiere gerade...';
      } else if (st.mode === 'error' && st.username) {
        elAccountCloudStatus.textContent = '@' + st.username + ' · Sync-Fehler: ' + (st.error || 'Verbindung prüfen');
      } else if (st.mode === 'offline') {
        elAccountCloudStatus.textContent = st.pendingChanges
          ? 'Offline · Ungesicherte Änderungen werden gesynct, sobald du wieder online bist.'
          : 'Offline · Änderungen werden lokal gepuffert.';
      } else {
        elAccountCloudStatus.textContent = 'Nicht angemeldet · Daten werden nur lokal in diesem Browser gespeichert.';
      }
    }
    if (elAccountCloudOpenBtn) elAccountCloudOpenBtn.hidden = loggedIn;
    if (elAccountCloudSyncBtn) elAccountCloudSyncBtn.hidden = !loggedIn;
    if (elAccountCloudLogoutBtn) elAccountCloudLogoutBtn.hidden = !loggedIn;
  }

  function setCloudAuthMode(mode) {
    cloudAuthMode = mode === 'signup' ? 'signup' : 'signin';
    if (elTabCloudSignin) {
      var isIn = cloudAuthMode === 'signin';
      elTabCloudSignin.classList.toggle('is-active', isIn);
      elTabCloudSignin.setAttribute('aria-selected', String(isIn));
    }
    if (elTabCloudSignup) {
      var isUp = cloudAuthMode === 'signup';
      elTabCloudSignup.classList.toggle('is-active', isUp);
      elTabCloudSignup.setAttribute('aria-selected', String(isUp));
    }
    if (elCloudAuthPassword) {
      elCloudAuthPassword.setAttribute('autocomplete', cloudAuthMode === 'signup' ? 'new-password' : 'current-password');
    }
    if (elCloudAuthSubmit) {
      elCloudAuthSubmit.textContent = cloudAuthMode === 'signup' ? 'Account erstellen & syncen' : 'Anmelden & syncen';
    }
    if (elCloudAuthHint) {
      elCloudAuthHint.textContent = cloudAuthMode === 'signup'
        ? 'Neuen Benutzernamen wählen – dein aktueller Stand wird dabei direkt in die Cloud übernommen.'
        : 'Keine E-Mail nötig – deine Decks & Karten werden live zwischen PC und iPhone synchronisiert.';
    }
    if (elCloudAuthError) {
      elCloudAuthError.hidden = true;
      elCloudAuthError.textContent = '';
    }
  }

  function openCloudAuthModal() {
    setCloudAuthMode('signin');
    if (elCloudAuthModal) {
      elCloudAuthModal.hidden = false;
      if (elCloudAuthUsername) {
        setTimeout(function () { elCloudAuthUsername.focus(); }, 40);
      }
    }
  }

  function closeCloudAuthModal() {
    if (elCloudAuthModal) elCloudAuthModal.hidden = true;
  }

  function getCloudSnapshot() {
    return {
      decks: state.decks || [],
      tasks: state.tasks || [],
      account: state.account || {},
      uiPrefs: {
        activeDeckId: state.activeDeckId || 'all',
        stagedDiscardIds: state.stagedDiscardIds || [],
        gridOrder: state.gridOrder || [],
        sortBy: state.sortBy || 'manual',
        cardColorMode: state.cardColorMode || 'category',
        deckLayoutMode: state.deckLayoutMode || 'symmetric',
        dockPosition: state.dockPosition || 'bottom',
        uiScale: state.uiScale || 100,
        deckAccentUi: !!state.deckAccentUi
      }
    };
  }

  function applyCloudSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return;
    isApplyingCloudSnapshot = true;
    try {
      if (Array.isArray(snap.decks) && snap.decks.length > 0) {
        state.decks = snap.decks.map(function (d, idx) {
          return {
            id: (d && d.id) || ('deck-' + idx),
            name: (d && d.name) || ('Deck ' + (idx + 1)),
            color: (d && d.color) || '#CD1719',
            folderPath: (d && d.folderPath) || '',
            imageData: (d && d.imageData) || null,
            imageFit: (d && d.imageFit) || 'cover',
            imageZoom: (d && typeof d.imageZoom === 'number') ? d.imageZoom : 1,
            imageOffsetX: (d && typeof d.imageOffsetX === 'number') ? d.imageOffsetX : 0,
            imageOffsetY: (d && typeof d.imageOffsetY === 'number') ? d.imageOffsetY : 0,
            stickers: Array.isArray(d && d.stickers) ? d.stickers : [],
            archived: !!(d && d.archived),
            archivedAt: (d && typeof d.archivedAt === 'number') ? d.archivedAt : null,
            is_shared: !!(d && d.is_shared)
          };
        });
      } else if (Array.isArray(snap.decks) && snap.decks.length === 0) {
        state.decks = [];
      }

      if (Array.isArray(snap.tasks)) {
        state.tasks = snap.tasks.map(function (t) {
          if (t && t.element === 'kampagne') t.element = 'grafik';
          migrateTaskRarity(t);
          if (t && t.deckId && !getDeckById(t.deckId)) t.deckId = '';
          if (t && !t.deckId) t.deckId = '';
          return t;
        });
      }

      if (snap.account && typeof snap.account === 'object') {
        Progression.saveAccount(snap.account);
        state.account = Progression.loadAccount();
      }

      var prefs = (snap.uiPrefs && typeof snap.uiPrefs === 'object') ? snap.uiPrefs : {};
      if (prefs.activeDeckId === 'all' || prefs.activeDeckId === 'unassigned' || getActiveDeckById(prefs.activeDeckId)) {
        state.activeDeckId = prefs.activeDeckId;
      } else if (state.activeDeckId !== 'all' && state.activeDeckId !== 'unassigned' && !getActiveDeckById(state.activeDeckId)) {
        state.activeDeckId = 'all';
      }
      if (Array.isArray(prefs.stagedDiscardIds)) {
        state.stagedDiscardIds = prefs.stagedDiscardIds.filter(function (id) {
          return state.tasks.some(function (t) { return t.id === id && t.status === 'open'; }) || isEnergyIdInAccount(id);
        });
      }
      if (Array.isArray(prefs.gridOrder)) {
        state.gridOrder = prefs.gridOrder.filter(function (id) { return typeof id === 'string' && id; });
      }
      if (prefs.sortBy && ['manual', 'due', 'rarity', 'newest'].indexOf(prefs.sortBy) !== -1) {
        state.sortBy = prefs.sortBy;
        if (elCardSortSelect) elCardSortSelect.value = state.sortBy;
    syncSortDropdownUi();
        try { localStorage.setItem(SORT_STORAGE_KEY, state.sortBy); } catch (e) {}
      }
      if (prefs.cardColorMode === 'skb') {
        state.cardColorMode = 'skb';
      } else {
        state.cardColorMode = 'category';
      }
      try { localStorage.setItem(CARD_COLOR_MODE_KEY, state.cardColorMode); } catch (e) {}
      if (prefs.deckLayoutMode === 'symmetric' || prefs.deckLayoutMode === 'default') {
        state.deckLayoutMode = prefs.deckLayoutMode;
        try { localStorage.setItem(DECK_LAYOUT_MODE_KEY, state.deckLayoutMode); } catch (e) {}
      } else {
        state.deckLayoutMode = 'symmetric';
      }
      if (prefs.dockPosition === 'left' || prefs.dockPosition === 'bottom') {
        state.dockPosition = prefs.dockPosition;
        try { localStorage.setItem(DOCK_POSITION_KEY, state.dockPosition); } catch (e) {}
      } else {
        state.dockPosition = 'bottom';
      }
      if (typeof prefs.uiScale === 'number' && prefs.uiScale >= 80 && prefs.uiScale <= 120) {
        state.uiScale = prefs.uiScale;
        try { localStorage.setItem(UI_SCALE_KEY, String(state.uiScale)); } catch (e) {}
      } else {
        state.uiScale = 100;
      }
      state.deckAccentUi = state.cardColorMode !== 'skb';
      try { localStorage.setItem(DECK_ACCENT_KEY, state.deckAccentUi ? '1' : '0'); } catch (e) {}

      saveDecks();
      saveState();
      populateDeckSelects();
      syncCardColorModeUi();
      syncDeckAccentModeUi();
      syncDeckLayoutModeUi();
      syncDockPositionUi();
      syncUiScaleUi();
      updateHeaderStats();
      updateHydrationUi();
      renderProjectDeckBar();
      renderGrid();
      if (elAccountModal && !elAccountModal.hidden) renderAccountModal();
      if (elModal && !elModal.hidden && state.selectedTaskId) {
        var stillExists = state.tasks.some(function (t) { return t.id === state.selectedTaskId; });
        if (stillExists) {
          renderInspectorContent();
        } else {
          closeInspector(true);
        }
      }
    } finally {
      isApplyingCloudSnapshot = false;
    }
  }

  if (elCloudAuthBtn) {
    elCloudAuthBtn.addEventListener('click', function () {
      var st = window.BreuerCloud ? window.BreuerCloud.getStatus() : null;
      if (st && st.isLoggedIn) {
        openAccountModal();
      } else {
        openCloudAuthModal();
      }
    });
  }
  if (elAccountCloudOpenBtn) {
    elAccountCloudOpenBtn.addEventListener('click', function () {
      closeAccountModal();
      openCloudAuthModal();
    });
  }
  if (elAccountCloudSyncBtn) {
    elAccountCloudSyncBtn.addEventListener('click', function () {
      if (!window.BreuerCloud) return;
      window.BreuerCloud.pushToCloud().then(function (ok) {
        if (ok) showToast('☁ Mit Cloud synchronisiert', false);
      });
    });
  }
  if (elAccountCloudLogoutBtn) {
    elAccountCloudLogoutBtn.addEventListener('click', function () {
      if (!window.BreuerCloud) return;
      window.BreuerCloud.signOut().then(function () {
        showToast('Abgemeldet (lokaler Modus aktiv)', false);
      });
    });
  }
  if (elCloudAuthBackdrop) elCloudAuthBackdrop.addEventListener('click', closeCloudAuthModal);
  if (elCloudAuthClose) elCloudAuthClose.addEventListener('click', closeCloudAuthModal);
  if (elTabCloudSignin) elTabCloudSignin.addEventListener('click', function () { setCloudAuthMode('signin'); });
  if (elTabCloudSignup) elTabCloudSignup.addEventListener('click', function () { setCloudAuthMode('signup'); });

  if (elCloudAuthForm) {
    elCloudAuthForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!window.BreuerCloud) return;
      var username = elCloudAuthUsername ? elCloudAuthUsername.value.trim() : '';
      var password = elCloudAuthPassword ? elCloudAuthPassword.value : '';
      if (elCloudAuthError) {
        elCloudAuthError.hidden = true;
        elCloudAuthError.textContent = '';
      }
      if (elCloudAuthSubmit) elCloudAuthSubmit.disabled = true;

      var op = cloudAuthMode === 'signup'
        ? window.BreuerCloud.signUp(username, password)
        : window.BreuerCloud.signIn(username, password);

      op.then(function (res) {
        if (elCloudAuthSubmit) elCloudAuthSubmit.disabled = false;
        if (elCloudAuthPassword) elCloudAuthPassword.value = '';
        closeCloudAuthModal();
        showToast('☁ Angemeldet als @' + ((res && res.username) || username), true);
      }).catch(function (err) {
        if (elCloudAuthSubmit) elCloudAuthSubmit.disabled = false;
        if (elCloudAuthError) {
          elCloudAuthError.textContent = (err && err.message) ? err.message : 'Anmeldung fehlgeschlagen.';
          elCloudAuthError.hidden = false;
        }
      });
    });
  }

  window.addEventListener('breuer:progression-changed', function () {
    if (!isDemoPreviewMode && !isApplyingCloudSnapshot && window.BreuerCloud) {
      window.BreuerCloud.schedulePush();
    }
  });

  function clearLocalProfileAndData() {
    state.decks = createStarterDecks();
    state.tasks = [];
    state.activeDeckId = 'all';
    state.stagedDiscardIds = [];
    state.gridOrder = [];
    state.account = Progression.resetLocalAccount ? Progression.resetLocalAccount(true) : Progression.createDefaultAccount();
    saveDecks();
    saveState();
    populateDeckSelects();
    renderProjectDeckBar();
    renderGrid();
    updateHeaderStats();
    updateHydrationUi();
    if (elAccountModal && !elAccountModal.hidden) renderAccountModal();
  }

  window.CueCardsStats = function () {
    return Progression.computeStats
      ? Progression.computeStats(state.tasks, state.decks, state.account)
      : null;
  };

  if (window.BreuerCloud) {
    window.BreuerCloud.init({
      getSnapshot: getCloudSnapshot,
      applySnapshot: applyCloudSnapshot,
      onStatusChange: updateCloudUiStatus,
      onClearLocalData: clearLocalProfileAndData
    });
  }

  syncDiscardStickyTop();
  updateHydrationUi();
  setInterval(function () {
    updateHydrationUi();
    if (Progression.ensureDailyWaterRefill && Progression.ensureDailyWaterRefill(state.account)) {
      renderGrid();
    }
  }, 30000);
})();
