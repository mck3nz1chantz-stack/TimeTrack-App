// ============================================================
//  TimeTrack v4.2.9 - Core Logic (external file)
//  v4.2.9: Role home populated by area access (write vs view-only); plant directory is OpsHome only
//  v4.2.8: Dedicated Plant map CTA bar → OpsHome crop; Back returns to timer
//  v4.2.7: Header OpsHome never closes a panel onto the timer — always navigate to :8770 view=area
//  v4.2.6: Header Back always leaves for OpsHome area crop (no TT plant floor / area hub)
//  v4.2.5: Login → new study (permitted cells only); no in-app Plant Floor (OpsHome is the map)
//  v4.2.4: Phase 2 can(action,user,study) permission API + wire gates
//  v4.2.3: DebugFix — areasMatch access, approved→draft on edit, safe storage load
//  Phase 1 shell + OpsHub: home = timer for selected cell/area (map is fallback)
//  Loaded by TimeTrackv4.html
//  Product: TimeTrack. Storage keys: timetrack_* (clean break; old demo stdwork_* data not migrated)
//  Runtime role ids (no silent wipe): TMO · FACILITATOR · WTL · CI · ADMIN · OPERATOR
//  Soft-alias (labels only): WTL = Manager/Work Team Leader product language
// ============================================================

        const APP_VERSION = '4.2.9';
        const APP_NAME = 'TimeTrack';
        const APP_TAGLINE = 'Time study & standardized work';
        /** PlantForge OpsHub: approved rates for staffing (export only — no timer math change) */
        const PLANTFORGE_STDWORK_FACTS_KEY = 'plantforge.facts.stdwork.v1';
        const PLACE_TREE_TT_KEY = 'timetrack_place_tree_bag_v1';
        const BACKUP_SCHEMA = 'TimeTrackBackup.v1';
        let pendingBackupImport = null;
        const INTEGRATION_SETTINGS_KEY = 'timetrack_integration_settings_v24';
        const SCADA_HANDOFF_SCHEMA = 1;
        const DRAFT_REMINDER_DAYS = 7;
        const SECURITY_SETTINGS_KEY = 'timetrack_security_settings_v22';
        const NOTIFICATION_SETTINGS_KEY = 'timetrack_notification_settings_v22';
        const NOTIFICATION_PREFS_KEY = 'timetrack_notification_prefs_v23';
        const NOTIFICATION_ID_COUNTER_KEY = 'timetrack_notification_id_counter_v22';
        const NOTIFICATION_PRUNE_DAYS = 90;
        const COMPANY_BRANDING_KEY = 'timetrack_company_branding_v21';
        const GUIDED_TOUR_KEY = 'timetrack_guided_tour_completed_v22';
        const SHOP_LAYOUT_KEY = 'timetrack_shop_layout_v25';
        const ROLE_LABELS_KEY = 'timetrack_role_labels_v25';
        const SESSION_CONTEXT_KEY = 'timetrack_session_context_v25';
        let linkedStudyDragIndex = null;
        const LINE_REPORT_MAX_AREAS = 4;
        let lineReportSelectedAreas = [];
        const TT_LOGO_SRC = 'assets/tt-mark.svg';
        const WACT_CONTRIB_PREF_KEY = 'timetrack_wact_contrib_v21';
        const STD_DOC_PDF_ORIENTATION_KEY = 'timetrack_std_doc_pdf_orientation_v22';
        const STD_DOC_LETTER_PORTRAIT = { widthIn: 8.5, heightIn: 11 };
        const STD_DOC_LETTER_LANDSCAPE = { widthIn: 11, heightIn: 8.5 };
        const PWA_INSTALL_DISMISS_KEY = 'timetrack_pwa_install_dismissed_v21';
        const FIRST_VISIT_NOTE_DISMISS_KEY = 'timetrack_first_visit_note_dismissed_v22';
        let deferredInstallPrompt = null;

        /** Default role display names — Admin name matrix (shop-configurable). Storage keys stay role ids. */
        const DEFAULT_ROLE_LABELS = {
            TMO: 'TMO',
            FACILITATOR: 'Facilitator',
            WTL: 'WTL',
            CI: 'Continuous Improvement',
            ADMIN: 'Admin',
            OPERATOR: 'Operator'
        };

// ==================== 1. GLOBAL STATE ====================
        let currentUser = null;
        let areas = ["ASM02", "ASM05", "ASM07", "ASM11", "ASM55"];
        let shopLayout = null;             // departments → areas (Admin-replaceable mock map)
        let roleLabels = { ...DEFAULT_ROLE_LABELS };
        let sessionContext = {
            departmentId: null,
            areaId: null,
            stationHint: null,
            fromOpsHub: false,
            returnUrl: null,
            /** Auth C4: 'view' = ungated completed studies; null = capture cold-open when from hub */
            mode: null,
            /** OpsHub role hint (operator | tmo | admin | …) */
            roleHint: null,
            plantUserId: null,
            plantUserName: null,
            workspaceId: null
        };
        let opsHomePlaceTree = null;
        let pendingAuthAction = null;      // { type: 'create'|'settings'|'open-study', studyId?, canEdit? }
        let captureSessionReadOnly = false; // set per capture open (managers may edit when intentional)
        let studies = [];
        let deletedStudies = [];           // Soft-deleted studies with audit metadata
        let laps = [];                     // Current study elements
        let cycleTimes = [];               // Current study full cycles
        let startTime = 0;
        let elapsedTime = 0;
        let isRunning = false;
        let timerInterval = null;
        let workflowMode = 'elements';     // 'elements' | 'cycles'
        let cycleElementLapIndex = 0;      // Next element index for Element Lap in cycles mode
        let cycleElementLapAnchor = 0;     // Main-timer ms at last Element Lap (split timing)
        let pendingDeleteStudyId = null;
        let pendingRejectStudyId = null;
        let captureStudyId = null;         // loaded study id for in-place edits
        let captureChildStudyRefs = [];    // linked sub-process refs while in capture view
        let captureOpenStudyDetailsOnShow = false; // auto-open Study Details panel once on new study
        let navStack = [];
        const NAVIGABLE_VIEWS = new Set([
            'shop-map', 'area-hub', 'login',
            'admin-home', 'tmo-home', 'wtl-home', 'operator-home',
            'capture', 'studies', 'notifications'
        ]);
        let notificationFilter = 'all';
        let swipeBackTouch = { startX: 0, startY: 0, tracking: false };
        let elementsDefineFinalized = false;
        let companyBranding = { companyName: '', logoBase64: null };
        let guidedTourIndex = 0;
        let guidedTourActive = false;
        let guidedTourDemoCapture = false;
        let guidedTourPreparing = false;
        let guidedTourNavGeneration = 0;
        let guidedTourScrollLockY = 0;
        const HEADER_MOBILE_MENU_IDS = ['header-share-btn', 'header-glossary-btn', 'header-help-btn', 'header-settings-btn', 'notifications-btn', 'logout-btn'];
        const HEADER_MOBILE_MENU_LABELS = {
            'header-share-btn': 'Share app',
            'header-glossary-btn': 'Glossary',
            'header-help-btn': 'Quick tour',
            'header-settings-btn': 'Settings',
            'notifications-btn': 'Notifications',
            'logout-btn': 'Logout'
        };
        const APP_SHARE_ENTRY_FILE = 'TimeTrackv4.html';
        let workInstructions = [];         // { id, html, imageBase64? }
        let periodicWorkItems = [];        // { id, name, itemType, observations[], intervalUnits?, remarks? }

        let users = [];
        let notifications = [];
        let densityMode = 'comfortable';
        let showWactContribution = localStorage.getItem(WACT_CONTRIB_PREF_KEY) !== '0';
        let securitySettings = { pinEnabled: false, rolePins: { ADMIN: '', WTL: '', TMO: '' } };
        let notificationSettings = {
            draftReminderDays: DRAFT_REMINDER_DAYS,
            wtlApprovalNudgeDays: 3,
            wtlStaleSubmittedDays: 7
        };
        let notificationPrefsByUser = {};
        let notificationPrefsPanelOpen = false;
        let integrationSettings = {
            mode: 'standalone',
            plantId: '',
            autoHandoffOnApprove: false
        };

        // Modal / per-element timer state
        let modalLapIndex = null;
        let modalPeriodicIndex = null;   // when timing periodic/change-over items
        let modalStart = 0;
        let modalElapsed = 0;
        let modalRunning = false;
        let modalInterval = null;

        // Manage modal tab
        let currentManageTab = 'areas';
        let manageModalBackdropDown = false;

        // ==================== 2. DEFAULTS & HELPERS ====================
        function escapeHtml(str) {
            if (str == null) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function generateNotificationId() {
            let counter = parseInt(localStorage.getItem(NOTIFICATION_ID_COUNTER_KEY) || '0', 10);
            if (!Number.isFinite(counter)) counter = 0;
            counter += 1;
            localStorage.setItem(NOTIFICATION_ID_COUNTER_KEY, String(counter));
            return Date.now() * 1000 + (counter % 1000);
        }

        function loadSecuritySettings() {
            try {
                const raw = localStorage.getItem(SECURITY_SETTINGS_KEY);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                securitySettings = {
                    pinEnabled: !!parsed.pinEnabled,
                    rolePins: {
                        ADMIN: String(parsed.rolePins?.ADMIN || ''),
                        WTL: String(parsed.rolePins?.WTL || ''),
                        TMO: String(parsed.rolePins?.TMO || '')
                    }
                };
            } catch (_) { /* keep defaults */ }
        }

        function saveSecuritySettings() {
            localStorage.setItem(SECURITY_SETTINGS_KEY, JSON.stringify(securitySettings));
        }

        function loadNotificationSettings() {
            try {
                const raw = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                notificationSettings = {
                    draftReminderDays: Math.max(1, parseInt(parsed.draftReminderDays, 10) || DRAFT_REMINDER_DAYS),
                    wtlApprovalNudgeDays: Math.max(1, parseInt(parsed.wtlApprovalNudgeDays, 10) || 3),
                    wtlStaleSubmittedDays: Math.max(1, parseInt(parsed.wtlStaleSubmittedDays, 10) || 7)
                };
            } catch (_) { /* keep defaults */ }
        }

        function saveNotificationSettings() {
            localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(notificationSettings));
        }

        function loadIntegrationSettings() {
            try {
                const raw = localStorage.getItem(INTEGRATION_SETTINGS_KEY);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                integrationSettings = {
                    mode: parsed.mode === 'ignition-ready' ? 'ignition-ready' : 'standalone',
                    plantId: String(parsed.plantId || '').trim(),
                    autoHandoffOnApprove: !!parsed.autoHandoffOnApprove
                };
            } catch (_) { /* keep defaults */ }
        }

        function saveIntegrationSettings() {
            localStorage.setItem(INTEGRATION_SETTINGS_KEY, JSON.stringify(integrationSettings));
        }

        function isIgnitionReadyMode() {
            return integrationSettings.mode === 'ignition-ready';
        }

        function syncIntegrationSettingsUI() {
            const standalone = document.getElementById('integration-mode-standalone');
            const ignitionReady = document.getElementById('integration-mode-ignition-ready');
            const plantId = document.getElementById('integration-plant-id');
            const autoHandoff = document.getElementById('integration-auto-handoff');
            const extras = document.getElementById('integration-ignition-extras');
            if (standalone) standalone.checked = integrationSettings.mode === 'standalone';
            if (ignitionReady) ignitionReady.checked = integrationSettings.mode === 'ignition-ready';
            if (plantId) plantId.value = integrationSettings.plantId || '';
            if (autoHandoff) {
                autoHandoff.checked = integrationSettings.autoHandoffOnApprove;
                autoHandoff.disabled = !isIgnitionReadyMode();
            }
            if (extras) extras.classList.toggle('hidden', !isIgnitionReadyMode());
        }

        function onIntegrationModeChange() {
            const ignitionReady = document.getElementById('integration-mode-ignition-ready');
            integrationSettings.mode = ignitionReady?.checked ? 'ignition-ready' : 'standalone';
            syncIntegrationSettingsUI();
            syncScadaMappingSectionVisibility();
            renderStudiesList();
        }

        function saveIntegrationSettingsFromUI() {
            const plantId = document.getElementById('integration-plant-id');
            const autoHandoff = document.getElementById('integration-auto-handoff');
            integrationSettings.plantId = (plantId?.value || '').trim();
            integrationSettings.autoHandoffOnApprove = isIgnitionReadyMode() && !!autoHandoff?.checked;
            saveIntegrationSettings();
            syncIntegrationSettingsUI();
            syncScadaMappingSectionVisibility();
            renderStudiesList();
            showToast('Plant integration settings saved', 'success');
        }

        function normalizeScadaMapping(mapping) {
            if (!mapping || typeof mapping !== 'object') return null;
            const normalized = {
                lineTag: String(mapping.lineTag || '').trim(),
                stationTag: String(mapping.stationTag || '').trim(),
                cycleCompleteTag: String(mapping.cycleCompleteTag || '').trim(),
                partCountTag: String(mapping.partCountTag || '').trim()
            };
            const hasValue = Object.values(normalized).some(Boolean);
            return hasValue ? normalized : null;
        }

        function suggestScadaTagsFromStudy(area, station) {
            const areaSlug = (area || 'AREA').replace(/[^A-Za-z0-9]/g, '') || 'AREA';
            const stationSlug = (station || 'Station').replace(/[^A-Za-z0-9]/g, '_').replace(/_+/g, '_') || 'Station';
            const prefix = `${areaSlug}/${stationSlug}`;
            return {
                lineTag: `${areaSlug}/Line1`,
                stationTag: prefix,
                cycleCompleteTag: `${prefix}/CycleComplete`,
                partCountTag: `${prefix}/PartCount`
            };
        }

        function getScadaMappingFromUI() {
            if (!isIgnitionReadyMode()) return null;
            return normalizeScadaMapping({
                lineTag: document.getElementById('scada-line-tag')?.value,
                stationTag: document.getElementById('scada-station-tag')?.value,
                cycleCompleteTag: document.getElementById('scada-cycle-complete-tag')?.value,
                partCountTag: document.getElementById('scada-part-count-tag')?.value
            });
        }

        function syncScadaMappingUI(study) {
            const mapping = normalizeScadaMapping(study?.scadaMapping) || {};
            const fields = [
                ['scada-line-tag', mapping.lineTag],
                ['scada-station-tag', mapping.stationTag],
                ['scada-cycle-complete-tag', mapping.cycleCompleteTag],
                ['scada-part-count-tag', mapping.partCountTag]
            ];
            fields.forEach(([id, value]) => {
                const el = document.getElementById(id);
                if (el) el.value = value || '';
            });
        }

        function syncScadaMappingSectionVisibility() {
            const section = document.getElementById('scada-mapping-section');
            if (!section) return;
            section.classList.toggle('hidden', !isIgnitionReadyMode());
        }

        function onScadaMappingChange() {
            if (isReadOnlyMode()) return;
            persistCaptureStudyFields();
        }

        function suggestScadaTagsForCapture() {
            if (isReadOnlyMode()) return;
            const area = document.getElementById('area-select')?.value?.trim() || '';
            const station = document.getElementById('station-input')?.value?.trim() || '';
            const suggested = suggestScadaTagsFromStudy(area, station);
            Object.entries({
                'scada-line-tag': suggested.lineTag,
                'scada-station-tag': suggested.stationTag,
                'scada-cycle-complete-tag': suggested.cycleCompleteTag,
                'scada-part-count-tag': suggested.partCountTag
            }).forEach(([id, value]) => {
                const el = document.getElementById(id);
                if (el) el.value = value;
            });
            persistCaptureStudyFields();
            showToast('Suggested Ignition tag paths from area + station', 'info');
        }

        function buildScadaHandoffElements(study) {
            const allowance = study.allowancePct || 12;
            const elements = [];
            if (study.workflowMode === 'cycles' && study.cycleTimes?.length) {
                const avg = study.cycleTimes.reduce((a, b) => a + b, 0) / study.cycleTimes.length;
                const stdMs = getStandardTime(Math.round(avg), allowance);
                elements.push({
                    order: 0,
                    name: 'Full cycle',
                    type: 'cycle',
                    standardMs: stdMs,
                    standardSec: Math.round(stdMs) / 1000,
                    vaCategory: null
                });
            }
            (study.laps || []).forEach((lap, i) => {
                if (!isRegularElement(lap)) return;
                const st = calculateStats(lap.observations || []);
                if (!st.count) return;
                const stdMs = getStandardTime(st.avg, allowance);
                elements.push({
                    order: lap.number || (i + 1),
                    name: formatElementLabel(lap, i),
                    type: 'element',
                    partNumber: getLapPartNumber(lap) || null,
                    standardMs: stdMs,
                    standardSec: Math.round(stdMs) / 1000,
                    vaCategory: normalizeVaCategory(lap.vaCategory),
                    avgMs: st.avg,
                    fluctPct: st.avg > 0 ? Math.round(((st.max - st.min) / st.avg) * 100) : null
                });
            });
            return elements;
        }

        function buildScadaHandoffPayload(study) {
            const metrics = getStudyMetrics(study);
            const wactMs = getStudyWACT(study);
            const mapped = normalizeScadaMapping(study.scadaMapping);
            const suggested = suggestScadaTagsFromStudy(study.area, study.station);
            const tagPaths = mapped || suggested;
            return {
                handoffSchema: SCADA_HANDOFF_SCHEMA,
                generatedAt: new Date().toISOString(),
                source: {
                    app: APP_NAME,
                    version: APP_VERSION,
                    integrationMode: integrationSettings.mode,
                    plantId: integrationSettings.plantId || null
                },
                study: {
                    id: study.id,
                    name: study.studyName || 'Untitled',
                    area: study.area || study.ownerCell || null,
                    station: study.station || null,
                    status: getStudyStatus(study),
                    approvedAt: study.approvedAt || null,
                    approvedBy: study.approvedBy || null,
                    submittedAt: study.submittedAt || null,
                    workflowMode: study.workflowMode || 'elements',
                    allowancePct: study.allowancePct || 12,
                    wactMs,
                    wactSec: metrics.wactSec > 0 ? metrics.wactSec : (wactMs > 0 ? Math.round(wactMs / 1000) : null),
                    taktSec: metrics.taktSec,
                    headroomPct: metrics.headroomPct,
                    targetCycleMs: wactMs > 0 ? wactMs : null,
                    elements: buildScadaHandoffElements(study),
                    scadaMapping: mapped
                },
                ignition: {
                    platform: 'inductive-automation-ignition',
                    tagPaths,
                    suggestedTagPaths: suggested,
                    ingestNotes: 'Drop this file on a plant file share or ingest via Ignition Gateway script. No live connection from the TimeTrack tablet app.'
                }
            };
        }

        function downloadScadaHandoffFile(study) {
            const payload = buildScadaHandoffPayload(study);
            const safeArea = (study.area || 'area').replace(/[^a-z0-9]/gi, '_');
            const safeName = (study.studyName || 'study').replace(/[^a-z0-9]/gi, '_');
            const uri = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
            const link = document.createElement('a');
            link.href = uri;
            link.download = `TimeTrack_SCADA_${safeArea}_${safeName}_handoff.json`;
            link.click();
        }

        function exportScadaHandoff(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            if (!can('exportReleased', currentUser, study)) {
                showToast(canDenialReason('exportReleased', currentUser, study) || 'SCADA handoff requires an approved study', 'warn');
                return;
            }
            downloadScadaHandoffFile(study);
            showToast('SCADA handoff downloaded', 'success');
        }

        function exportAllApprovedScadaHandoff() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const approved = studies.filter(s => getStudyStatus(s) === 'approved');
            if (!approved.length) {
                showToast('No approved studies to export', 'info');
                return;
            }
            const payload = {
                handoffSchema: SCADA_HANDOFF_SCHEMA,
                batch: true,
                generatedAt: new Date().toISOString(),
                source: {
                    app: APP_NAME,
                    version: APP_VERSION,
                    integrationMode: integrationSettings.mode,
                    plantId: integrationSettings.plantId || null
                },
                handoffs: approved.map(buildScadaHandoffPayload)
            };
            const uri = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
            const link = document.createElement('a');
            link.href = uri;
            link.download = `TimeTrack_SCADA_batch_${new Date().toISOString().slice(0, 10)}.json`;
            link.click();
            showToast(`SCADA batch handoff downloaded (${approved.length} studies)`, 'success');
        }

        function maybeAutoDownloadScadaHandoff(study) {
            if (!isIgnitionReadyMode() || !integrationSettings.autoHandoffOnApprove || !study) return;
            if (getStudyStatus(study) !== 'approved') return;
            downloadScadaHandoffFile(study);
            showToast('SCADA handoff file downloaded', 'info');
        }

        function syncSecuritySettingsUI() {
            const enabled = document.getElementById('security-pin-enabled');
            const adminPin = document.getElementById('security-pin-admin');
            const wtlPin = document.getElementById('security-pin-wtl');
            const tmoPin = document.getElementById('security-pin-tmo');
            if (enabled) enabled.checked = securitySettings.pinEnabled;
            if (adminPin) adminPin.value = securitySettings.rolePins.ADMIN || '';
            if (wtlPin) wtlPin.value = securitySettings.rolePins.WTL || '';
            if (tmoPin) tmoPin.value = securitySettings.rolePins.TMO || '';
            toggleLoginPinField();
        }

        function syncNotificationSettingsUI() {
            const draftDays = document.getElementById('notif-setting-draft-days');
            const nudgeDays = document.getElementById('notif-setting-nudge-days');
            const staleDays = document.getElementById('notif-setting-stale-days');
            if (draftDays) draftDays.value = String(notificationSettings.draftReminderDays);
            if (nudgeDays) nudgeDays.value = String(notificationSettings.wtlApprovalNudgeDays);
            if (staleDays) staleDays.value = String(notificationSettings.wtlStaleSubmittedDays);
        }

        function saveSecuritySettingsFromUI() {
            const enabled = document.getElementById('security-pin-enabled');
            const adminPin = document.getElementById('security-pin-admin');
            const wtlPin = document.getElementById('security-pin-wtl');
            const tmoPin = document.getElementById('security-pin-tmo');
            securitySettings.pinEnabled = !!enabled?.checked;
            securitySettings.rolePins.ADMIN = (adminPin?.value || '').replace(/\D/g, '').slice(0, 6);
            securitySettings.rolePins.WTL = (wtlPin?.value || '').replace(/\D/g, '').slice(0, 6);
            securitySettings.rolePins.TMO = (tmoPin?.value || '').replace(/\D/g, '').slice(0, 6);
            saveSecuritySettings();
            toggleLoginPinField();
            showToast('Security settings saved');
        }

        function saveNotificationSettingsFromUI() {
            const draftDays = parseInt(document.getElementById('notif-setting-draft-days')?.value, 10);
            const nudgeDays = parseInt(document.getElementById('notif-setting-nudge-days')?.value, 10);
            const staleDays = parseInt(document.getElementById('notif-setting-stale-days')?.value, 10);
            notificationSettings.draftReminderDays = Math.max(1, draftDays || DRAFT_REMINDER_DAYS);
            notificationSettings.wtlApprovalNudgeDays = Math.max(1, nudgeDays || 3);
            notificationSettings.wtlStaleSubmittedDays = Math.max(1, staleDays || 7);
            saveNotificationSettings();
            showToast('Notification settings saved');
        }

        function toggleLoginPinField() {
            const field = document.getElementById('login-pin-field');
            const role = document.getElementById('login-role')?.value;
            if (!field) return;
            const pinRequired = securitySettings.pinEnabled && role && securitySettings.rolePins[role];
            field.style.display = pinRequired ? 'block' : 'none';
        }

        function validateLoginPin(role) {
            if (!securitySettings.pinEnabled) return true;
            const expected = securitySettings.rolePins[role];
            if (!expected) return true;
            const entered = (document.getElementById('login-pin')?.value || '').replace(/\D/g, '');
            if (entered !== expected) {
                showToast('Incorrect PIN for this role. Ask your Admin if you forgot it.', 'warn');
                return false;
            }
            return true;
        }

        function pruneOldNotifications() {
            const cutoff = Date.now() - NOTIFICATION_PRUNE_DAYS * 86400000;
            const before = notifications.length;
            notifications = notifications.filter(n => {
                const handled = n.read || (n.readBy && Object.keys(n.readBy).length > 0)
                    || (n.dismissedBy && Object.keys(n.dismissedBy).length > 0);
                if (!handled) return true;
                const ts = n.createdAt ? new Date(n.createdAt).getTime() : 0;
                return !ts || ts > cutoff;
            });
            if (notifications.length !== before) saveToStorage();
        }

        function getNotificationUserKey(user) {
            if (!user) return '';
            const cell = user.assignedCell || (user.assignedCells || []).join(',');
            return `${user.role}|${user.name}|${cell}`;
        }

        function getDefaultNotificationPrefs(role) {
            return {
                approvals: true,
                reminders: role === 'TMO' || role === 'FACILITATOR',
                alerts: role === 'WTL' || role === 'CI' || role === 'TMO' || role === 'FACILITATOR' || role === 'ADMIN',
                dismissOnOpen: false
            };
        }

        function loadNotificationPrefs() {
            try {
                const raw = localStorage.getItem(NOTIFICATION_PREFS_KEY);
                notificationPrefsByUser = raw ? JSON.parse(raw) : {};
            } catch (_) {
                notificationPrefsByUser = {};
            }
        }

        function saveNotificationPrefs() {
            localStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(notificationPrefsByUser));
        }

        function getNotificationPrefsForUser(user) {
            if (!user) return getDefaultNotificationPrefs('TMO');
            const key = getNotificationUserKey(user);
            if (!notificationPrefsByUser[key]) {
                notificationPrefsByUser[key] = getDefaultNotificationPrefs(user.role);
            }
            return notificationPrefsByUser[key];
        }

        function getNotificationCategory(type) {
            if (type === 'approval_request' || type === 'study_approved' || type === 'study_rejected') return 'approvals';
            if (type === 'draft_reminder') return 'reminders';
            if (type === 'wtl_alert' || type === 'wtl_stale_submitted' || type === 'approval_nudge') return 'alerts';
            return 'alerts';
        }

        function notificationMatchesUserPrefs(n, user) {
            if (!user || !n) return false;
            const prefs = getNotificationPrefsForUser(user);
            const category = getNotificationCategory(n.type);
            if (category === 'approvals') return prefs.approvals !== false;
            if (category === 'reminders') return prefs.reminders !== false;
            return prefs.alerts !== false;
        }

        function isNotificationDismissedForUser(n, user) {
            if (!user || !n) return false;
            return !!n.dismissedBy?.[getNotificationUserKey(user)];
        }

        function isNotificationReadForUser(n, user) {
            if (!user || !n) return false;
            if (isNotificationDismissedForUser(n, user)) return true;
            const key = getNotificationUserKey(user);
            if (n.readBy?.[key]) return true;
            if (n.read && !n.readBy) return true;
            return false;
        }

        function setNotificationReadForUser(n, user, read = true) {
            if (!n || !user) return;
            const key = getNotificationUserKey(user);
            if (!n.readBy) n.readBy = {};
            if (read) n.readBy[key] = new Date().toISOString();
            else delete n.readBy[key];
        }

        function dismissNotificationForUser(n, user) {
            if (!n || !user) return;
            const key = getNotificationUserKey(user);
            if (!n.dismissedBy) n.dismissedBy = {};
            n.dismissedBy[key] = new Date().toISOString();
            setNotificationReadForUser(n, user, true);
        }

        function markStudyNotificationsReadForUser(studyId, types, user) {
            if (!user) return;
            notifications.forEach(n => {
                if (n.studyId === studyId && types.includes(n.type)) {
                    setNotificationReadForUser(n, user, true);
                }
            });
        }

        function appendStudyHistory(study, action, note) {
            if (!study) return;
            if (!Array.isArray(study.history)) study.history = [];
            study.history.unshift({
                at: new Date().toISOString(),
                action,
                by: currentUser?.name || 'System',
                byRole: currentUser?.role || 'System',
                note: note || ''
            });
        }

        function getStudyHistoryActionMeta(action) {
            const meta = {
                submitted: { label: 'SUBMITTED', chip: 'bg-amber-900/80 text-amber-300' },
                approved: { label: 'APPROVED', chip: 'bg-emerald-900/80 text-emerald-300' },
                rejected: { label: 'REJECTED', chip: 'bg-red-900/80 text-red-300' },
                saved: { label: 'SAVED', chip: 'bg-zinc-800 text-zinc-300' },
                returned_to_draft: { label: 'EDITED (RE-APPROVE)', chip: 'bg-violet-900/80 text-violet-300' }
            };
            return meta[action] || { label: String(action || 'EVENT').toUpperCase(), chip: 'bg-zinc-800 text-zinc-300' };
        }

        function getStudyHistoryEntries(study) {
            if (!study) return [];
            const entries = Array.isArray(study.history) ? [...study.history] : [];
            if (entries.length) {
                return entries.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
            }
            const legacy = [];
            if (study.submittedAt && getStudyStatus(study) !== 'draft') {
                legacy.push({
                    at: study.submittedAt,
                    action: 'submitted',
                    by: study.createdBy || 'TMO',
                    byRole: 'TMO',
                    note: 'Submitted for WTL approval'
                });
            }
            if (study.rejectedAt) {
                legacy.push({
                    at: study.rejectedAt,
                    action: 'rejected',
                    by: study.rejectedBy || 'WTL',
                    byRole: 'WTL',
                    note: study.lastRejectionReason || 'Returned for revision'
                });
            }
            if (study.approvedAt) {
                legacy.push({
                    at: study.approvedAt,
                    action: 'approved',
                    by: study.approvedBy || 'WTL',
                    byRole: 'WTL',
                    note: 'Study approved'
                });
            }
            return legacy.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
        }

        function renderStudyHistoryContent(study) {
            const container = document.getElementById('study-history-content');
            const subtitle = document.getElementById('study-history-subtitle');
            if (!container || !study) return;
            if (subtitle) {
                const safeName = escapeHtml(study.studyName || 'Untitled');
                const safeArea = escapeHtml(study.area || '');
                subtitle.textContent = `${safeName}${safeArea ? ` • ${safeArea}` : ''} • ${getStudyStatus(study).toUpperCase()}`;
            }
            const entries = getStudyHistoryEntries(study);
            if (!entries.length) {
                container.innerHTML = `<div class="text-zinc-500 py-8 text-center text-sm">No approval history recorded yet.<br><span class="text-xs mt-2 block">History is added when a study is submitted, approved, or rejected.</span></div>`;
                return;
            }
            container.innerHTML = '';
            entries.forEach(entry => {
                const meta = getStudyHistoryActionMeta(entry.action);
                const div = document.createElement('div');
                div.className = 'bg-zinc-950 border border-zinc-700 rounded-2xl p-4 mb-3';
                const safeWhen = escapeHtml(entry.at ? new Date(entry.at).toLocaleString() : 'Unknown time');
                const safeBy = escapeHtml(entry.by || 'System');
                const safeRole = escapeHtml(entry.byRole || '');
                const safeNote = escapeHtml(entry.note || '');
                div.innerHTML = `
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-2 mb-1">
                                <span class="text-xs px-2 py-0.5 rounded font-semibold tracking-wider ${meta.chip}">${meta.label}</span>
                                <span class="text-xs text-zinc-500">${safeWhen}</span>
                            </div>
                            <div class="text-sm text-zinc-300">${safeNote}</div>
                            <div class="text-xs text-zinc-500 mt-1">by ${safeBy}${safeRole ? ` (${safeRole})` : ''}</div>
                        </div>
                    </div>`;
                container.appendChild(div);
            });
        }

        function openStudyHistoryModal(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            const modal = document.getElementById('study-history-modal');
            if (!modal) return;
            renderStudyHistoryContent(study);
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function openCaptureStudyHistory() {
            if (!captureStudyId) {
                showToast('Save or load a study first', 'info');
                return;
            }
            openStudyHistoryModal(captureStudyId);
        }

        function closeStudyHistoryModal() {
            const modal = document.getElementById('study-history-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function updateCaptureHistoryButtonVisibility() {
            const btn = document.getElementById('capture-history-btn');
            if (!btn) return;
            btn.classList.toggle('hidden', !captureStudyId);
        }

        function getNotificationTypeLabel(type) {
            const labels = {
                approval_request: 'APPROVAL',
                study_approved: 'APPROVED',
                study_rejected: 'REJECTED',
                draft_reminder: 'REMINDER',
                wtl_alert: 'ALERT',
                wtl_stale_submitted: 'STALE',
                approval_nudge: 'NUDGE'
            };
            return labels[type] || 'ALERT';
        }

        function formatTime(ms) {
            if (!ms || ms < 0) ms = 0;
            const totalSeconds = Math.floor(ms / 1000);
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;
            const hundredths = Math.floor((ms % 1000) / 10);
            return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
        }

        let captureHapticSupported = null;
        let captureClickCtx = null;
        const CAPTURE_CLICK_PREF_KEY = 'timetrack_capture_click_v1';
        const recordGuardUntil = Object.create(null);
        const CAPTURE_HAPTIC_PATTERNS = {
            lap: [30],
            element: [48, 28, 52],
            cycle: [22, 40, 22],
            finalize: [35, 55, 35],
        };

        function getRecordGuardMs() {
            const raw = getComputedStyle(document.documentElement).getPropertyValue('--tt-record-guard-ms').trim();
            const n = parseInt(raw, 10);
            return Number.isFinite(n) && n > 0 ? n : 280;
        }

        function getRecordPressMs() {
            const raw = getComputedStyle(document.documentElement).getPropertyValue('--tt-record-press-ms').trim();
            const n = parseInt(raw, 10);
            return Number.isFinite(n) && n > 0 ? n : 200;
        }

        function getRecordHaloMs() {
            const raw = getComputedStyle(document.documentElement).getPropertyValue('--tt-record-halo-ms').trim();
            const n = parseInt(raw, 10);
            return Number.isFinite(n) && n > 0 ? n : 280;
        }

        function prefersReducedMotion() {
            return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        }

        function isCaptureClickEnabled() {
            if (prefersReducedMotion()) return false;
            try {
                if (localStorage.getItem(CAPTURE_CLICK_PREF_KEY) === '0') return false;
            } catch (_) { /* ignore */ }
            return true;
        }

        function supportsCaptureHaptic() {
            if (captureHapticSupported !== null) return captureHapticSupported;
            const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
            if (/iPhone|iPad|iPod/.test(ua)) {
                captureHapticSupported = false;
                return false;
            }
            if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
                captureHapticSupported = false;
                return false;
            }
            const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
            const touchCapable = 'ontouchstart' in window || (navigator.maxTouchPoints > 0);
            captureHapticSupported = coarsePointer || touchCapable;
            return captureHapticSupported;
        }

        function triggerCaptureHaptic(kind) {
            if (!supportsCaptureHaptic()) return false;
            const pattern = CAPTURE_HAPTIC_PATTERNS[kind];
            if (!pattern) return false;
            try {
                navigator.vibrate(pattern);
                return true;
            } catch (_) {
                return false;
            }
        }

        function triggerCaptureClick() {
            if (!isCaptureClickEnabled()) return;
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                if (!captureClickCtx) captureClickCtx = new AC();
                if (captureClickCtx.state === 'suspended') captureClickCtx.resume();
                const t = captureClickCtx.currentTime;
                const osc = captureClickCtx.createOscillator();
                const gain = captureClickCtx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(1480, t);
                gain.gain.setValueAtTime(0.07, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
                osc.connect(gain);
                gain.connect(captureClickCtx.destination);
                osc.start(t);
                osc.stop(t + 0.06);
            } catch (_) { /* audio blocked */ }
        }

        function announceRecordConfirm(kind) {
            const live = document.getElementById('record-confirm-live');
            if (!live) return;
            const msg = kind === 'cycle' ? 'Cycle recorded' : kind === 'finalize' ? 'Elements finalized' : 'Element recorded';
            live.textContent = '';
            window.setTimeout(() => { live.textContent = msg; }, 20);
        }

        function flashRecordElementButton(buttonEl) {
            if (!buttonEl || buttonEl.disabled || buttonEl.classList.contains('opacity-50')) return;
            const pressMs = getRecordPressMs();
            const haloMs = getRecordHaloMs();
            buttonEl.classList.add('record-element-btn--pressed', 'record-element-btn--halo');
            window.setTimeout(() => buttonEl.classList.remove('record-element-btn--pressed'), pressMs);
            window.setTimeout(() => buttonEl.classList.remove('record-element-btn--halo'), haloMs);
        }

        function flashCaptureEdge(nearEl) {
            const modal = nearEl && nearEl.closest ? nearEl.closest('#elemental-modal') : null;
            const shell = modal || document.getElementById('view-capture');
            if (!shell) return;
            shell.classList.add('record-capture-edge-flash');
            window.setTimeout(() => shell.classList.remove('record-capture-edge-flash'), getRecordHaloMs());
        }

        function confirmCaptureFeel(buttonEl, kind) {
            flashRecordElementButton(buttonEl);
            flashCaptureEdge(buttonEl);
            const buzzed = triggerCaptureHaptic(kind);
            if (!buzzed) triggerCaptureClick();
            announceRecordConfirm(kind);
        }

        function recordGuardAllows(controlId) {
            if (!controlId) return true;
            const until = recordGuardUntil[controlId] || 0;
            return Date.now() >= until;
        }

        function markRecordGuard(controlId) {
            if (!controlId) return;
            recordGuardUntil[controlId] = Date.now() + getRecordGuardMs();
        }

        function syncRecordElementButtonChrome() {
            const lapBtn = document.getElementById('lap-btn');
            const elLapBtn = document.getElementById('element-lap-btn');
            if (lapBtn) {
                lapBtn.classList.remove('record-element-btn', 'record-cycle-btn');
                if (workflowMode === 'elements') {
                    lapBtn.classList.add('record-element-btn');
                } else {
                    lapBtn.classList.add('record-cycle-btn');
                }
            }
            if (elLapBtn) {
                elLapBtn.classList.toggle('record-element-btn', workflowMode === 'cycles');
            }
        }

        function calculateStats(observations) {
            if (!observations || observations.length === 0) {
                return { count: 0, avg: 0, std: 0, min: 0, max: 0 };
            }
            const count = observations.length;
            const sum = observations.reduce((a, b) => a + b, 0);
            const avg = sum / count;
            const variance = observations.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / count;
            const std = Math.sqrt(variance);
            return {
                count,
                avg: Math.round(avg),
                std: Math.round(std),
                min: Math.min(...observations),
                max: Math.max(...observations)
            };
        }

        function getAllowance() {
            const input = document.getElementById('allowance-input');
            return input ? (parseFloat(input.value) || 12) : 12;
        }

        function getStandardTime(avgMs, allowancePct) {
            if (!avgMs || avgMs <= 0) return 0;
            return Math.round(avgMs * (1 + (allowancePct / 100)));
        }

        function isRegularElement(lap) {
            return !lap?.workType || lap.workType === 'regular';
        }

        const VA_CATEGORIES = ['value-added', 'necessary-nva', 'waste'];

        function normalizeVaCategory(va) {
            return VA_CATEGORIES.includes(va) ? va : 'value-added';
        }

        function getVaCategoryLabel(va) {
            const labels = { 'value-added': 'VA', 'necessary-nva': 'NNVA', 'waste': 'Waste' };
            return labels[normalizeVaCategory(va)] || 'VA';
        }

        function getVaCategoryFullLabel(va) {
            const labels = {
                'value-added': 'Value-Added',
                'necessary-nva': 'Necessary NVA',
                'waste': 'Waste'
            };
            return labels[normalizeVaCategory(va)] || 'Value-Added';
        }

        function getVaMetricInfoKey(va) {
            const keys = { 'value-added': 'va', 'necessary-nva': 'nnva', 'waste': 'waste' };
            return keys[normalizeVaCategory(va)] || 'va';
        }

        function getVaShortTip(va) {
            const tips = {
                'value-added': 'Work the customer pays for — directly changes the product',
                'necessary-nva': 'Required today but not value-added — a kaizen target',
                'waste': 'Could be removed now — extra motion, rework, or waiting'
            };
            return tips[normalizeVaCategory(va)] || tips['value-added'];
        }

        function renderVaInfoButton(metricKey, ariaLabel) {
            const label = ariaLabel || 'Learn more';
            return `<button type="button" onclick="showMetricInfo('${metricKey}')" class="metric-info-btn text-zinc-500 shrink-0" aria-label="${label}"><i class="fa-solid fa-info-circle"></i></button>`;
        }

        function renderVaTermChip(vaCat) {
            const cat = normalizeVaCategory(vaCat);
            const label = getVaCategoryLabel(cat);
            const key = getVaMetricInfoKey(cat);
            const tip = getVaShortTip(cat);
            const colorClass = cat === 'waste' ? 'va-term-chip--waste'
                : (cat === 'necessary-nva' ? 'va-term-chip--nnva' : 'va-term-chip--va');
            return `<button type="button" onclick="showMetricInfo('${key}')" class="va-term-chip ${colorClass}" title="${tip}" aria-label="${getVaCategoryFullLabel(cat)} — ${tip}">${label}</button>`;
        }

        function renderVaFieldControl(index, vaCat, readOnly, isCycleMode) {
            const cat = normalizeVaCategory(vaCat);
            const colorClass = cat === 'waste' ? 'text-red-400 border-red-800/60'
                : (cat === 'necessary-nva' ? 'text-amber-400 border-amber-800/60' : 'text-emerald-400 border-emerald-800/60');
            if (readOnly || isCycleMode) {
                return renderVaTermChip(cat);
            }
            return `<div class="inline-flex items-center gap-0.5 max-w-full">
                <select onchange="setLapVaCategory(${index}, this.value)" class="va-category-select flex-1 min-w-0 bg-zinc-950 border border-zinc-700 rounded-lg px-1.5 py-1 text-[10px] min-h-[44px] max-w-[5.5rem] ${colorClass}" title="${getVaShortTip(cat)}">
                    <option value="value-added" ${cat === 'value-added' ? 'selected' : ''}>VA</option>
                    <option value="necessary-nva" ${cat === 'necessary-nva' ? 'selected' : ''}>NNVA</option>
                    <option value="waste" ${cat === 'waste' ? 'selected' : ''}>Waste</option>
                </select>
                ${renderVaInfoButton('vaCategories', 'What are VA, NNVA, and Waste?')}
            </div>`;
        }

        function normalizeLapFields(lap) {
            if (!lap) return lap;
            lap.vaCategory = normalizeVaCategory(lap.vaCategory);
            if (lap.keyPoints == null) lap.keyPoints = '';
            if (lap.reasonsWhy == null) lap.reasonsWhy = '';
            if (lap.partNumber == null) lap.partNumber = '';
            else lap.partNumber = String(lap.partNumber).trim();
            const goalParsed = parseFloat(lap.goalSec);
            lap.goalSec = goalParsed > 0 ? goalParsed : null;
            return lap;
        }

        function getLapPartNumber(lap) {
            return (lap && lap.partNumber ? String(lap.partNumber) : '').trim();
        }

        function formatElementLabel(lap, fallbackIndex) {
            const name = (lap && lap.name) ? String(lap.name).trim() : '';
            const base = name || `Element ${lap?.number || (fallbackIndex != null ? fallbackIndex + 1 : '')}`.trim();
            const pn = getLapPartNumber(lap);
            return pn ? `${base} (part: ${pn})` : base;
        }

        function parseGoalSecInput(elId) {
            const v = parseFloat(document.getElementById(elId)?.value);
            return v > 0 ? v : null;
        }

        function normalizeStudyGoals(raw) {
            if (!raw || typeof raw !== 'object') return { studySec: null, processSec: null };
            const studySec = parseFloat(raw.studySec);
            const processSec = parseFloat(raw.processSec);
            return {
                studySec: studySec > 0 ? studySec : null,
                processSec: processSec > 0 ? processSec : null
            };
        }

        function getStudyGoalsFromUI() {
            return {
                studySec: parseGoalSecInput('study-goal-study-sec'),
                processSec: parseGoalSecInput('study-goal-process-sec')
            };
        }

        function setStudyGoalsOnUI(goals) {
            const g = normalizeStudyGoals(goals);
            const studyEl = document.getElementById('study-goal-study-sec');
            const processEl = document.getElementById('study-goal-process-sec');
            if (studyEl) studyEl.value = g.studySec != null ? g.studySec : '';
            if (processEl) processEl.value = g.processSec != null ? g.processSec : '';
        }

        function getLapGoalStatus(lap, allowance) {
            if (!lap?.goalSec || lap.goalSec <= 0) return null;
            const st = getLapStats(lap, allowance);
            if (!st.count) return { state: 'pending', goalSec: lap.goalSec, actualSec: null };
            const actualSec = Math.round((st.standardTime || st.avg) / 1000);
            return {
                state: actualSec <= lap.goalSec ? 'met' : 'miss',
                goalSec: lap.goalSec,
                actualSec
            };
        }

        function formatGoalBadgeHtml(status) {
            if (!status) return '';
            if (status.state === 'pending') {
                return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md border border-zinc-700 text-[10px] text-zinc-500 font-mono" title="Goal ≤ ${status.goalSec}s">Goal ≤${status.goalSec}s</span>`;
            }
            const met = status.state === 'met';
            const cls = met ? 'border-emerald-800/60 text-emerald-400 bg-emerald-950/30' : 'border-red-800/60 text-red-400 bg-red-950/30';
            const icon = met ? 'fa-check' : 'fa-triangle-exclamation';
            return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border ${cls} text-[10px] font-mono" title="Goal ≤ ${status.goalSec}s · Actual ${status.actualSec}s"><i class="fa-solid ${icon} text-[9px]" aria-hidden="true"></i> ≤${status.goalSec}s</span>`;
        }

        function defaultLapStdWorkFields() {
            return { keyPoints: '', reasonsWhy: '', vaCategory: 'value-added', partNumber: '' };
        }

        function computeStudyVaBreakdown(studyOrLaps, allowance) {
            const lapsArr = Array.isArray(studyOrLaps) ? studyOrLaps : (studyOrLaps?.laps || []);
            let vaMs = 0;
            let nnvaMs = 0;
            let wasteMs = 0;
            let totalMs = 0;
            lapsArr.filter(isRegularElement).forEach(lap => {
                const st = getLapStats(lap, allowance);
                if (!st.standardTime) return;
                totalMs += st.standardTime;
                const cat = normalizeVaCategory(lap.vaCategory);
                if (cat === 'necessary-nva') nnvaMs += st.standardTime;
                else if (cat === 'waste') wasteMs += st.standardTime;
                else vaMs += st.standardTime;
            });
            return {
                vaMs,
                nnvaMs,
                wasteMs,
                totalMs,
                pctVa: totalMs > 0 ? Math.round((vaMs / totalMs) * 100) : null
            };
        }

        function computeFluctPct(min, max, avg) {
            if (!avg || avg <= 0 || min == null || max == null) return null;
            return Math.round(((max - min) / avg) * 100);
        }

        function formatFluctPctDisplay(min, max, avg) {
            const pct = computeFluctPct(min, max, avg);
            return pct != null ? pct + '%' : '—';
        }

        function getShiftFromUI() {
            const sel = document.getElementById('study-shift');
            const custom = document.getElementById('study-shift-custom')?.value?.trim() || '';
            const shift = sel?.value || 'Day';
            return { shift, shiftCustom: shift === 'Custom' ? custom : '' };
        }

        function getShiftLabel(study) {
            const shift = study?.shift || 'Day';
            if (shift === 'Custom' && study?.shiftCustom) return study.shiftCustom;
            return shift;
        }

        function getStudyAvailableWorkMin(study) {
            const m = study?.metrics || {};
            if (m.taktShiftHours > 0) {
                return Math.max(0, Math.round((m.taktShiftHours * 60) - (m.taktBreaksMin || 0)));
            }
            return null;
        }

        function getLapStats(lap, allowance) {
            if (lap.obsAvg != null && lap.standardTime != null && lap.observations?.length) {
                const stats = calculateStats(lap.observations);
                return {
                    count: lap.obsCount ?? stats.count,
                    avg: lap.obsAvg ?? stats.avg,
                    std: lap.obsStd ?? stats.std,
                    min: stats.min,
                    max: stats.max,
                    standardTime: lap.standardTime
                };
            }
            const stats = calculateStats(lap.observations || []);
            return {
                ...stats,
                standardTime: stats.count > 0 ? getStandardTime(stats.avg, allowance) : null
            };
        }

        function onShiftChange() {
            const wrap = document.getElementById('study-shift-custom-wrap');
            const sel = document.getElementById('study-shift');
            if (wrap) wrap.classList.toggle('hidden', sel?.value !== 'Custom');
            saveToStorage();
        }

        function updateStandardTimes() {
            renderLaps();
            renderCycleObservations();
            saveToStorage();
        }

        function areasMatch(a, b) {
            if (!a || !b) return false;
            return String(a).trim().toUpperCase() === String(b).trim().toUpperCase();
        }

        function isOpsHubCellContext() {
            if (!sessionContext.fromOpsHub || !sessionContext.areaId) return false;
            const currentArea = document.getElementById('area-select')?.value || sessionContext.areaId;
            return areasMatch(currentArea, sessionContext.areaId);
        }

        function isOpsHubViewMode() {
            if (!sessionContext.fromOpsHub) return false;
            if (sessionContext.mode === 'view') return true;
            const r = String(sessionContext.roleHint || '').toLowerCase();
            return r === 'operator' || r === 'op' || r === 'guest';
        }

        function isReadOnlyMode() {
            if (captureSessionReadOnly) return true;
            // Auth C4: OpsHub operator / mode=view → view completed studies only (no capture)
            if (isOpsHubViewMode()) return true;
            // OpsHub cold-open (TMO+): allow study setup + capture for the linked cell.
            // Export / approve still gated by currentUser elsewhere.
            if (!currentUser) {
                return !isOpsHubCellContext();
            }
            if (currentUser.role === 'OPERATOR') return true;
            // TMO / Facilitator: own assigned cell — or OpsHub deep-link cell (hub already scoped access)
            if (currentUser.role === 'TMO' || currentUser.role === 'FACILITATOR') {
                if (isOpsHubCellContext()) return false;
                const currentArea = document.getElementById('area-select')?.value;
                if (!currentArea) return false;
                return !areasMatch(currentArea, currentUser.assignedCell);
            }
            // WTL / CI may capture when intentionally editing (Phase 0 decision B)
            // ADMIN full edit
            return false;
        }

        function getRoleLabel(roleId) {
            if (!roleId) return '';
            return roleLabels[roleId] || DEFAULT_ROLE_LABELS[roleId] || roleId;
        }

        function getUserAreas(user) {
            if (!user) return [];
            if (user.role === 'CI' || user.role === 'ADMIN' || user.role === 'OPERATOR') {
                return areas.slice();
            }
            if (user.role === 'WTL') {
                return Array.isArray(user.assignedCells) ? user.assignedCells : [];
            }
            if ((user.role === 'TMO' || user.role === 'FACILITATOR') && user.assignedCell) {
                return [user.assignedCell];
            }
            return [];
        }

        function resolveAreaInList(areaId) {
            if (!areaId) return '';
            const match = areas.find((a) => areasMatch(a, areaId));
            return match || areaId;
        }

        /** Areas this session may time / filter — never the full plant if the user is scoped. */
        function getPermittedAreas() {
            if (currentUser) {
                const scoped = getUserAreas(currentUser);
                if (scoped.length) {
                    return scoped.map(resolveAreaInList).filter(Boolean);
                }
            }
            if (sessionContext.areaId) return [resolveAreaInList(sessionContext.areaId)];
            return areas.slice();
        }

        function applyUserAccessToSession() {
            if (!currentUser) return;
            const permitted = getPermittedAreas();
            if (!permitted.length) return;
            if (sessionContext.areaId && userHasAreaAccess(currentUser, sessionContext.areaId)) {
                sessionContext.areaId = resolveAreaInList(sessionContext.areaId);
            } else {
                sessionContext.areaId = permitted[0];
            }
            const dept = findDepartmentForArea(sessionContext.areaId);
            if (dept) sessionContext.departmentId = dept.id;
            saveSessionContext();
        }

        function getStationsForArea(areaId) {
            const labels = [];
            const add = (label) => {
                const t = String(label || '').trim();
                if (t && !labels.some((x) => x.toLowerCase() === t.toLowerCase())) labels.push(t);
            };
            if (opsHomePlaceTree?.stations && (!areaId || areasMatch(opsHomePlaceTree.areaId, areaId))) {
                opsHomePlaceTree.stations.forEach((s) => add(s.stationLabel));
            }
            try {
                const bag = loadOpsHomePlaceTreeBag();
                Object.values(bag || {}).forEach((tree) => {
                    if (!tree || !Array.isArray(tree.stations)) return;
                    if (areaId && tree.areaId && !areasMatch(tree.areaId, areaId)) return;
                    tree.stations.forEach((s) => add(s.stationLabel));
                });
            } catch (e) { /* ignore */ }
            return labels;
        }

        function syncStationSuggestions() {
            const input = document.getElementById('station-input');
            if (!input) return;
            let dl = document.getElementById('station-suggestions');
            if (!dl) {
                dl = document.createElement('datalist');
                dl.id = 'station-suggestions';
                input.setAttribute('list', 'station-suggestions');
                input.parentNode?.appendChild(dl);
            }
            const area = document.getElementById('area-select')?.value || sessionContext.areaId;
            dl.innerHTML = getStationsForArea(area)
                .map((s) => `<option value="${escapeHtml(s)}"></option>`)
                .join('');
        }

        function userHasAreaAccess(user, area) {
            if (!user || !area) return false;
            if (user.role === 'ADMIN' || user.role === 'CI') return true;
            // Case-insensitive — OpsHub / layout / login may differ in casing (asm02 vs ASM02)
            return getUserAreas(user).some((a) => areasMatch(a, area));
        }

        function studyAreaOf(study) {
            if (!study) return '';
            return study.area || study.ownerCell || '';
        }

        function studyMatchesArea(study, area) {
            if (!area) return false;
            return areasMatch(studyAreaOf(study), area);
        }

        function roleCanCreateStudy(role) {
            return role === 'TMO' || role === 'FACILITATOR' || role === 'WTL' || role === 'CI' || role === 'ADMIN';
        }

        function roleCanOpenSettings(role) {
            return role === 'ADMIN';
        }

        /** Capture-capable roles that own studies by assigned cell (not reviewers). */
        function isCaptureOwnerRole(role) {
            return role === 'TMO' || role === 'FACILITATOR';
        }

        /** True when user is TMO/Facilitator and study is in their assigned cell. */
        function isStudyCellOwner(user, study) {
            if (!user || !study || !isCaptureOwnerRole(user.role)) return false;
            const ownerArea = study.ownerCell || study.area;
            if (!ownerArea || !user.assignedCell) return false;
            return areasMatch(ownerArea, user.assignedCell);
        }

        /**
         * Phase 2 central permission API.
         * Prefer this for all mutations/UI gates. Never weaker than prior
         * isReadOnlyMode / canApproveStudy intent — tighten only.
         *
         * Actions: createStudy | editStudy | timeCapture | lineTools | submit |
         * approve | reject | requestChanges | deleteStudy | exportReleased |
         * manageLayout | viewDiagnostics | openSettings
         *
         * @param {string} action
         * @param {object|null} [user=currentUser]
         * @param {object|null} [study]
         * @returns {boolean}
         */
        function can(action, user, study) {
            if (arguments.length < 2) user = currentUser;
            const role = user?.role || null;

            switch (action) {
                case 'openSettings':
                case 'manageLayout':
                    return role === 'ADMIN';

                case 'viewDiagnostics':
                    // Admin full; CI plant-wide; WTL scoped views later — role gate only here
                    return role === 'ADMIN' || role === 'CI' || role === 'WTL';

                case 'createStudy':
                    return !!user && roleCanCreateStudy(role);

                case 'editStudy': {
                    if (!user || !study) return false;
                    if (role === 'OPERATOR') return false;
                    if (role === 'ADMIN') return true;
                    if (isCaptureOwnerRole(role)) return isStudyCellOwner(user, study);
                    // WTL / CI may edit when they have area access (Phase 0 decision B)
                    if (role === 'WTL' || role === 'CI') {
                        return userHasAreaAccess(user, study.area || study.ownerCell);
                    }
                    return false;
                }

                case 'timeCapture': {
                    // Align with isReadOnlyMode: OpsHub view mode never captures
                    if (isOpsHubViewMode()) return false;
                    if (captureSessionReadOnly && study && captureStudyId === study.id) return false;
                    if (!user) {
                        // OpsHub cold-open: allow capture for linked cell without login
                        return isOpsHubCellContext();
                    }
                    if (role === 'OPERATOR') return false;
                    if (role === 'ADMIN') return true;
                    if (isCaptureOwnerRole(role)) {
                        if (isOpsHubCellContext()) return true;
                        if (study) return isStudyCellOwner(user, study);
                        const currentArea = document.getElementById('area-select')?.value || sessionContext.areaId;
                        if (!currentArea) return true;
                        return areasMatch(currentArea, user.assignedCell);
                    }
                    // WTL / CI intentional capture (decision B)
                    if (role === 'WTL' || role === 'CI') {
                        if (study) return userHasAreaAccess(user, study.area || study.ownerCell);
                        return true;
                    }
                    return false;
                }

                case 'lineTools':
                    // Calculators: TMO / Facilitator / Admin; WTL/CI may open (view/what-if kept for now)
                    return role === 'TMO' || role === 'FACILITATOR' || role === 'ADMIN'
                        || role === 'WTL' || role === 'CI';

                case 'submit': {
                    if (!user || !roleCanCreateStudy(role)) return false;
                    if (role === 'OPERATOR') return false;
                    // New capture (no study yet): create-capable roles
                    if (!study) return true;
                    if (role === 'ADMIN') return true;
                    if (isCaptureOwnerRole(role)) return isStudyCellOwner(user, study);
                    if (role === 'WTL' || role === 'CI') {
                        return userHasAreaAccess(user, study.area || study.ownerCell);
                    }
                    return false;
                }

                case 'approve': {
                    // TMO / Facilitator / Operator never approve (own or otherwise)
                    if (!user || !study) return false;
                    if (getStudyStatus(study) !== 'submitted') return false;
                    if (!getCompositeChildApprovalStatus(study).ok) return false;
                    if (role === 'ADMIN' || role === 'CI') return true;
                    if (role === 'WTL') return userHasAreaAccess(user, study.area || study.ownerCell);
                    return false;
                }

                case 'reject':
                case 'requestChanges':
                    // Same gate as approve (submitted + role/area + composite)
                    return can('approve', user, study);

                case 'deleteStudy': {
                    if (!user || !study) return false;
                    if (role === 'ADMIN') return true;
                    if (isCaptureOwnerRole(role)) return isStudyCellOwner(user, study);
                    if (role === 'WTL' || role === 'CI') {
                        return userHasAreaAccess(user, study.area || study.ownerCell);
                    }
                    return false;
                }

                case 'exportReleased': {
                    // Released / SCADA-style push: approved only; Manager(WTL)/CI/Admin
                    if (!user || !study) return false;
                    if (getStudyStatus(study) !== 'approved') return false;
                    if (role === 'ADMIN' || role === 'CI') return true;
                    if (role === 'WTL') return userHasAreaAccess(user, study.area || study.ownerCell);
                    return false;
                }

                default:
                    return false;
            }
        }

        /** Human reason when can() is false — for toasts / disabled UI. */
        function canDenialReason(action, user, study) {
            if (arguments.length < 2) user = currentUser;
            if (can(action, user, study)) return '';
            if (!user) return 'Sign in required for this action.';
            const role = user.role;
            switch (action) {
                case 'approve':
                case 'reject':
                case 'requestChanges':
                    if (role === 'TMO' || role === 'FACILITATOR') {
                        return 'Capture roles cannot approve or reject — submit for WTL/CI review.';
                    }
                    if (study && getStudyStatus(study) !== 'submitted') {
                        return 'Only submitted studies can be approved or rejected.';
                    }
                    if (study && !getCompositeChildApprovalStatus(study).ok) {
                        return 'All linked sub-processes must be approved first.';
                    }
                    if (role === 'WTL' && study && !userHasAreaAccess(user, study.area || study.ownerCell)) {
                        return 'Outside your assigned area(s).';
                    }
                    return 'You do not have permission for this review action.';
                case 'deleteStudy':
                    return 'You do not have permission to delete this study.';
                case 'createStudy':
                    return 'Your role cannot create standards. Sign in as TMO, Facilitator, WTL, CI, or Admin.';
                case 'editStudy':
                case 'timeCapture':
                    return 'Read-only — you cannot edit or capture on this study.';
                case 'submit':
                    return 'You cannot submit this study for approval.';
                case 'exportReleased':
                    if (study && getStudyStatus(study) !== 'approved') {
                        return 'Export of released standards requires an approved study.';
                    }
                    return 'Only WTL, CI, or Admin can export released standards.';
                case 'openSettings':
                case 'manageLayout':
                    return 'Admin sign-in required.';
                case 'viewDiagnostics':
                    return 'Diagnostics require WTL, CI, or Admin.';
                case 'lineTools':
                    return 'Line tools are not available for this role.';
                default:
                    return 'Permission denied.';
            }
        }

        /** Guard helper: if !can, toast reason and return false. */
        function requireCan(action, user, study) {
            if (arguments.length < 2) user = currentUser;
            if (can(action, user, study)) return true;
            showToast(canDenialReason(action, user, study), 'warn');
            return false;
        }

        function getDefaultShopLayout() {
            // Mock plant layout — Admin-replaceable later (Phase 6). Existing ASM* cells live under Assembly.
            return {
                version: 1,
                plantName: 'Plant Floor',
                mapNote: 'Mock shop map — replaceable by Admin later',
                departments: [
                    {
                        id: 'assembly',
                        name: 'Assembly',
                        color: '#f59e0b',
                        map: { x: 3, y: 6, w: 50, h: 58 },
                        areas: ['ASM02', 'ASM05', 'ASM07', 'ASM11', 'ASM55']
                    },
                    {
                        id: 'shipping',
                        name: 'Shipping',
                        color: '#38bdf8',
                        map: { x: 56, y: 6, w: 41, h: 28 },
                        areas: ['SHP01']
                    },
                    {
                        id: 'paint',
                        name: 'Paint',
                        color: '#a78bfa',
                        map: { x: 56, y: 38, w: 41, h: 26 },
                        areas: ['PNT01']
                    },
                    {
                        id: 'fabrication',
                        name: 'Fabrication',
                        color: '#34d399',
                        map: { x: 3, y: 68, w: 94, h: 26 },
                        areas: ['FAB01', 'FAB02']
                    }
                ]
            };
        }

        function normalizeShopLayout(raw) {
            const base = getDefaultShopLayout();
            if (!raw || typeof raw !== 'object' || !Array.isArray(raw.departments)) return base;
            return {
                version: 1,
                plantName: String(raw.plantName || base.plantName),
                mapNote: String(raw.mapNote || base.mapNote),
                departments: raw.departments.map((d, i) => ({
                    id: String(d.id || `dept-${i}`),
                    name: String(d.name || `Department ${i + 1}`),
                    color: String(d.color || '#71717a'),
                    map: {
                        x: Number(d.map?.x) || 0,
                        y: Number(d.map?.y) || 0,
                        w: Number(d.map?.w) || 20,
                        h: Number(d.map?.h) || 20
                    },
                    areas: Array.isArray(d.areas) ? d.areas.map(String) : []
                }))
            };
        }

        function syncAreasFromShopLayout() {
            if (!shopLayout?.departments) return;
            const fromLayout = [];
            shopLayout.departments.forEach(d => {
                (d.areas || []).forEach(a => {
                    if (a && !fromLayout.includes(a)) fromLayout.push(a);
                });
            });
            // Keep any extra areas already on device (custom) that are not on the mock map yet
            areas.forEach(a => {
                if (a && !fromLayout.includes(a)) fromLayout.push(a);
            });
            if (fromLayout.length) areas = fromLayout;
        }

        function loadShopLayout() {
            try {
                const saved = localStorage.getItem(SHOP_LAYOUT_KEY);
                shopLayout = saved ? normalizeShopLayout(JSON.parse(saved)) : getDefaultShopLayout();
            } catch (e) {
                shopLayout = getDefaultShopLayout();
            }
            syncAreasFromShopLayout();
        }

        function saveShopLayout() {
            if (!shopLayout) return;
            localStorage.setItem(SHOP_LAYOUT_KEY, JSON.stringify(shopLayout));
        }

        function loadRoleLabels() {
            try {
                const saved = localStorage.getItem(ROLE_LABELS_KEY);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    roleLabels = { ...DEFAULT_ROLE_LABELS, ...parsed };
                } else {
                    roleLabels = { ...DEFAULT_ROLE_LABELS };
                }
            } catch (e) {
                roleLabels = { ...DEFAULT_ROLE_LABELS };
            }
        }

        function saveRoleLabels() {
            localStorage.setItem(ROLE_LABELS_KEY, JSON.stringify(roleLabels));
        }

        function loadSessionContext() {
            try {
                const saved = localStorage.getItem(SESSION_CONTEXT_KEY);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    sessionContext = {
                        departmentId: parsed.departmentId || null,
                        areaId: parsed.areaId || null,
                        stationHint: parsed.stationHint || null,
                        fromOpsHub: !!parsed.fromOpsHub,
                        returnUrl: parsed.returnUrl || null,
                        mode: parsed.mode || null,
                        roleHint: parsed.roleHint || null,
                        plantUserId: parsed.plantUserId || null,
                        plantUserName: parsed.plantUserName || null,
                        workspaceId: parsed.workspaceId || null
                    };
                }
            } catch (e) {
                sessionContext = {
                    departmentId: null,
                    areaId: null,
                    stationHint: null,
                    fromOpsHub: false,
                    returnUrl: null,
                    mode: null,
                    roleHint: null,
                    plantUserId: null,
                    plantUserName: null,
                    workspaceId: null
                };
            }
        }

        function saveSessionContext() {
            localStorage.setItem(SESSION_CONTEXT_KEY, JSON.stringify({
                departmentId: sessionContext.departmentId || null,
                areaId: sessionContext.areaId || null,
                stationHint: sessionContext.stationHint || null,
                fromOpsHub: !!sessionContext.fromOpsHub,
                returnUrl: sessionContext.returnUrl || null,
                mode: sessionContext.mode || null,
                roleHint: sessionContext.roleHint || null,
                plantUserId: sessionContext.plantUserId || null,
                plantUserName: sessionContext.plantUserName || null,
                workspaceId: sessionContext.workspaceId || null
            }));
        }

        function slugOpsHomeStationId(label) {
            const s = String(label || 'station')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');
            return 'st-' + (s || 'station');
        }

        function canEditOpsHomeStations() {
            if (!sessionContext.fromOpsHub) return false;
            if (sessionContext.mode === 'view') return false;
            const r = String(sessionContext.roleHint || currentUser?.role || '').toLowerCase();
            return r === 'tmo' || r === 'admin' || r === 'facilitator';
        }

        function parsePlaceStationsPacked(raw) {
            if (!raw) return [];
            return String(raw)
                .split(',')
                .map((part) => {
                    const idx = part.indexOf(':');
                    const label = (idx >= 0 ? part.slice(0, idx) : part).trim();
                    const status = (idx >= 0 ? part.slice(idx + 1) : 'approved').trim() || 'approved';
                    if (!label) return null;
                    return {
                        stationId: slugOpsHomeStationId(label),
                        stationLabel: label,
                        status: status === 'proposed' ? 'proposed' : status === 'rejected' ? 'rejected' : 'approved',
                        methods: []
                    };
                })
                .filter(Boolean);
        }

        function placeTreeStorageKey() {
            const ws = sessionContext.workspaceId || 'no-ws';
            const area = sessionContext.areaId || 'cell';
            return `${ws}::${area}`;
        }

        function loadOpsHomePlaceTreeBag() {
            try {
                const raw = localStorage.getItem(PLACE_TREE_TT_KEY);
                return raw ? JSON.parse(raw) : {};
            } catch (e) {
                return {};
            }
        }

        function ensureOpsHomePlaceTree() {
            if (!sessionContext.fromOpsHub || !sessionContext.areaId) {
                opsHomePlaceTree = null;
                return;
            }
            const bag = loadOpsHomePlaceTreeBag();
            const key = placeTreeStorageKey();
            const packed = sessionContext._placeStationsRaw;
            const fromUrl = parsePlaceStationsPacked(packed);
            const stored = bag[key];
            if (stored && stored.schema === 'PlaceTree.v1' && Array.isArray(stored.stations) && stored.stations.length) {
                opsHomePlaceTree = stored;
            } else if (fromUrl.length) {
                opsHomePlaceTree = {
                    schema: 'PlaceTree.v1',
                    areaId: sessionContext.areaId,
                    areaLabel: sessionContext.areaId,
                    workspaceId: sessionContext.workspaceId || null,
                    stations: fromUrl
                };
            } else {
                opsHomePlaceTree = {
                    schema: 'PlaceTree.v1',
                    areaId: sessionContext.areaId,
                    areaLabel: sessionContext.areaId,
                    workspaceId: sessionContext.workspaceId || null,
                    stations: []
                };
            }
            opsHomePlaceTree.workspaceId = sessionContext.workspaceId || opsHomePlaceTree.workspaceId;
            renderOpsHomeStationsPanel();
        }

        function persistOpsHomePlaceTree() {
            if (!opsHomePlaceTree || !sessionContext.fromOpsHub) return;
            opsHomePlaceTree.schema = 'PlaceTree.v1';
            opsHomePlaceTree.areaId = sessionContext.areaId || opsHomePlaceTree.areaId;
            opsHomePlaceTree.areaLabel = sessionContext.areaId || opsHomePlaceTree.areaLabel;
            opsHomePlaceTree.workspaceId = sessionContext.workspaceId || null;
            try {
                const bag = loadOpsHomePlaceTreeBag();
                bag[placeTreeStorageKey()] = opsHomePlaceTree;
                localStorage.setItem(PLACE_TREE_TT_KEY, JSON.stringify(bag));
            } catch (e) { /* quota */ }

            const fact = {
                schema: 'PlantFact.v1',
                factId: `place-tree-${Date.now().toString(36)}`,
                factType: 'stdwork.place_tree',
                producedBy: 'timetrack',
                producedAt: new Date().toISOString(),
                workspaceId: sessionContext.workspaceId || null,
                hierarchy: {
                    cellId: sessionContext.areaId || null,
                    areaId: sessionContext.areaId || null
                },
                labels: { cell: sessionContext.areaId || null },
                payload: {
                    placeTree: opsHomePlaceTree,
                    workspaceId: sessionContext.workspaceId || null
                }
            };
            try {
                if (window.opener && !window.opener.closed) {
                    window.opener.postMessage(
                        {
                            source: 'timetrack',
                            type: 'plantforge.fact',
                            factType: 'stdwork.place_tree',
                            fact
                        },
                        '*'
                    );
                }
            } catch (e) { /* cross-origin */ }
            try {
                const cookiePayload = JSON.stringify(opsHomePlaceTree);
                if (cookiePayload.length < 3500) {
                    document.cookie =
                        'chantz_place_tree_bridge=' +
                        encodeURIComponent(cookiePayload) +
                        '; path=/; max-age=600; SameSite=Lax';
                }
            } catch (e) { /* ignore */ }
        }

        function renderOpsHomeStationsPanel() {
            const panel = document.getElementById('opshome-stations-panel');
            const list = document.getElementById('opshome-stations-list');
            const edit = document.getElementById('opshome-stations-edit');
            if (!panel || !list) return;
            const show = !!(sessionContext.fromOpsHub && sessionContext.areaId);
            panel.classList.toggle('hidden', !show);
            panel.hidden = !show;
            if (!show) return;
            const stations = (opsHomePlaceTree && opsHomePlaceTree.stations) || [];
            const canEdit = canEditOpsHomeStations();
            if (edit) edit.classList.toggle('hidden', !canEdit);
            if (edit) edit.classList.toggle('flex', canEdit);
            if (!stations.length) {
                list.innerHTML = '<li class="text-xs text-zinc-500">No stations yet — TMO can add names for this cell.</li>';
            } else {
                list.innerHTML = stations
                    .map((s, i) => {
                        const pending = s.status === 'proposed' ? ' · pending' : '';
                        const renameBtn = canEdit
                            ? `<button type="button" class="min-h-[44px] px-2 text-xs text-amber-300" data-rename="${i}">Rename</button>`
                            : '';
                        return `<li class="flex items-center justify-between gap-2 min-h-[44px] px-2 rounded-xl border border-zinc-800"><span class="text-sm text-zinc-200">${escapeHtml(s.stationLabel)}${pending}</span>${renameBtn}</li>`;
                    })
                    .join('');
                list.querySelectorAll('[data-rename]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const i = Number(btn.getAttribute('data-rename'));
                        renameOpsHomeStation(i);
                    });
                });
            }
        }

        function addOpsHomeStation() {
            if (!canEditOpsHomeStations()) {
                showToast('TMO (or Admin) adds stations', 'info');
                return;
            }
            const input = document.getElementById('opshome-station-new');
            const label = (input?.value || '').trim();
            if (!label) {
                showToast('Name the station', 'info');
                return;
            }
            if (!opsHomePlaceTree) ensureOpsHomePlaceTree();
            const exists = (opsHomePlaceTree.stations || []).some(
                (s) => String(s.stationLabel).toLowerCase() === label.toLowerCase()
            );
            if (exists) {
                showToast('That station already exists', 'info');
                return;
            }
            opsHomePlaceTree.stations.push({
                stationId: slugOpsHomeStationId(label),
                stationLabel: label,
                status: 'proposed',
                proposedBy: sessionContext.plantUserId || currentUser?.id || 'tmo',
                methods: []
            });
            if (input) input.value = '';
            persistOpsHomePlaceTree();
            renderOpsHomeStationsPanel();
            const st = document.getElementById('station-input');
            if (st && !st.value) st.value = label;
            showToast(`Station “${label}” proposed for ${sessionContext.areaId}`, 'success');
        }

        function renameOpsHomeStation(index) {
            if (!canEditOpsHomeStations() || !opsHomePlaceTree) return;
            const s = opsHomePlaceTree.stations[index];
            if (!s) return;
            const next = window.prompt('Rename station', s.stationLabel);
            if (next == null) return;
            const label = String(next).trim();
            if (!label) return;
            s.stationLabel = label;
            s.stationId = slugOpsHomeStationId(label);
            if (s.status === 'approved') s.status = 'proposed';
            persistOpsHomePlaceTree();
            renderOpsHomeStationsPanel();
            showToast(`Renamed — pending WTL on OpsHome`, 'success');
        }

        function isTimeTrackHref(href) {
            if (!href) return true;
            try {
                const u = new URL(String(href), window.location.href);
                const path = String(u.pathname || '').toLowerCase();
                if (path.includes('timetrack') || path.includes('/__tt')) return true;
                if (String(u.port) === '8771') return true;
                if (u.origin === window.location.origin && String(window.location.port) === '8771') {
                    return true;
                }
                return false;
            } catch (e) {
                return true;
            }
        }

        function opsHomeOriginBase() {
            // Floor map only — never Architecture Map :8768. Never TimeTrack :8771.
            let base = 'http://127.0.0.1:8770/';
            try {
                const h = (window.location.hostname || '').toLowerCase();
                const p = String(window.location.port || '');
                const proto = window.location.protocol || 'http:';
                if (
                    p === '8780' ||
                    h.endsWith('.trycloudflare.com') ||
                    h.endsWith('.loca.lt') ||
                    h.includes('ngrok')
                ) {
                    base = window.location.origin.replace(/\/$/, '') + '/';
                } else if (p === '8771' && h && h !== 'localhost' && h !== '127.0.0.1') {
                    base = `${proto}//${h}:8770/`;
                }
            } catch (e) { /* keep studio :8770 */ }
            return base;
        }

        function resolveOpsHubHomeUrl() {
            let raw = null;
            if (sessionContext.returnUrl && !isTimeTrackHref(sessionContext.returnUrl)) {
                raw = sessionContext.returnUrl;
            }
            try {
                const u = new URL(raw || opsHomeOriginBase(), window.location.href);
                u.hash = '';
                if (isTimeTrackHref(u.toString())) {
                    return paintOpsHomeAreaUrl(new URL(opsHomeOriginBase(), window.location.href));
                }
                return paintOpsHomeAreaUrl(u);
            } catch (e) {
                return opsHomeOriginBase();
            }
        }

        function paintOpsHomeAreaUrl(u) {
            if (sessionContext.areaId) {
                u.searchParams.set('cell', sessionContext.areaId);
                u.searchParams.set('view', 'area');
            } else {
                u.searchParams.set('view', 'map');
            }
            u.searchParams.delete('placeTree');
            return u.toString();
        }

        /** Leave TimeTrack for the OpsHome cell directory (same-tab). */
        function goOpsHome() {
            const href = resolveOpsHubHomeUrl();
            if (!href || isTimeTrackHref(href)) return false;
            try { persistOpsHomePlaceTree(); } catch (e) { /* ignore */ }
            window.location.replace(href);
            return true;
        }

        function onHeaderContextChip() {
            goOpsHome();
        }

        const FLOOR_APPS = [
            { id: 'timetrack', label: 'TimeTrack', port: '8771', path: '/TimeTrackv4.html' },
            { id: '5s-anchor', label: '5S Anchor', port: '5175', path: '/' },
            { id: 'moms-app', label: "M.O.M.'s App", port: '5176', path: '/' },
            { id: 'ftq-app', label: 'FTQ', port: '5177', path: '/' }
        ];

        function floorAppSwitchUrl(app) {
            try {
                const here = window.location;
                const u = new URL(here.origin);
                u.hostname = here.hostname;
                u.port = app.port;
                u.pathname = app.path;
                u.search = here.search;
                u.searchParams.set('source', 'opshub');
                if (sessionContext.areaId && !u.searchParams.get('cell')) {
                    u.searchParams.set('cell', sessionContext.areaId);
                }
                const home = resolveOpsHubHomeUrl();
                if (home) u.searchParams.set('returnUrl', home);
                return u.toString();
            } catch (e) {
                return null;
            }
        }

        function closeFloorAppDir() {
            const panel = document.getElementById('floor-app-dir');
            const btn = document.getElementById('header-apps-btn');
            if (panel) {
                panel.classList.add('hidden');
                panel.hidden = true;
            }
            if (btn) btn.setAttribute('aria-expanded', 'false');
        }

        function renderFloorAppDir() {
            const panel = document.getElementById('floor-app-dir');
            if (!panel) return;
            const home = resolveOpsHubHomeUrl();
            const rows = [];
            if (home) {
                rows.push(`<a role="menuitem" class="floor-app-dir-item" href="${escapeHtml(home)}">OpsHome · directory</a>`);
            }
            FLOOR_APPS.forEach((app) => {
                if (app.id === 'timetrack') return;
                const href = floorAppSwitchUrl(app);
                if (!href) return;
                rows.push(`<a role="menuitem" class="floor-app-dir-item" href="${escapeHtml(href)}">${escapeHtml(app.label)}</a>`);
            });
            panel.innerHTML = rows.join('') || '<p class="px-3 py-2 text-xs text-zinc-500">No other apps</p>';
        }

        function toggleFloorAppDir() {
            const panel = document.getElementById('floor-app-dir');
            const btn = document.getElementById('header-apps-btn');
            if (!panel || !btn) return;
            const open = panel.hidden;
            if (open) {
                renderFloorAppDir();
                panel.hidden = false;
                panel.classList.remove('hidden');
                btn.setAttribute('aria-expanded', 'true');
            } else {
                closeFloorAppDir();
            }
        }

        function bindFloorAppDir() {
            const btn = document.getElementById('header-apps-btn');
            if (!btn || btn.dataset.bound) return;
            btn.dataset.bound = '1';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFloorAppDir();
            });
            document.addEventListener('click', (e) => {
                const panel = document.getElementById('floor-app-dir');
                if (!panel || panel.hidden) return;
                if (panel.contains(e.target) || btn.contains(e.target)) return;
                closeFloorAppDir();
            });
        }

        function updateOpsHubHomeCta() {
            document.body.classList.toggle('from-opshub', !!sessionContext.fromOpsHub);
            const href = resolveOpsHubHomeUrl() || opsHomeOriginBase();
            const cell = sessionContext.areaId || '';
            const title = cell
                ? `Plant map — ${cell} directory and filters`
                : 'Plant map — directory and filters';
            const shortLabel = cell ? `Plant map · ${cell}` : 'Plant map';
            const headerBtn = document.getElementById('header-opshub-btn');
            if (headerBtn) {
                headerBtn.href = href;
                headerBtn.title = title;
            }
            const barLink = document.getElementById('map-dir-cta-link');
            if (barLink) {
                barLink.href = href;
                barLink.title = title;
            }
            const headerLabel = document.getElementById('header-opshub-label');
            if (headerLabel) headerLabel.textContent = 'Plant map';
            const barLabel = document.getElementById('map-dir-cta-label');
            if (barLabel) barLabel.textContent = shortLabel;
            const barHint = document.getElementById('map-dir-cta-hint');
            if (barHint) barHint.textContent = cell
                ? 'Filters · other apps for this cell'
                : 'Open the shop map directory';
            const chip = document.getElementById('header-context-chip');
            if (chip) chip.title = title;
            const fullMap = document.getElementById('area-hub-full-map');
            if (fullMap) fullMap.classList.add('hidden');
            const appsBtn = document.getElementById('header-apps-btn');
            if (appsBtn) {
                appsBtn.classList.add('hidden');
                appsBtn.hidden = true;
                appsBtn.setAttribute('aria-hidden', 'true');
            }
        }

        /** Register an area code/name so capture dropdowns and filters accept OpsHub cells. */
        function ensureAreaRegistered(areaKey) {
            const key = String(areaKey || '').trim();
            if (!key) return null;
            if (!areas.includes(key)) {
                areas.push(key);
                try {
                    localStorage.setItem('timetrack_areas_v20', JSON.stringify(areas));
                } catch (e) { /* ignore quota */ }
            }
            return key;
        }

        /**
         * OpsHub / PlantContext deep-link (query + sessionStorage).
         * Prefer human label (cell name) as TimeTrack area id so studies filter cleanly.
         * @returns {boolean} true if area context was applied
         */
        function applyExternalPlantContext() {
            let areaId = null;
            let areaLabel = null;
            let stationId = null;
            let fromOpsHub = false;
            let returnUrl = null;
            let mode = null;
            let roleHint = null;
            let plantUserId = null;
            let plantUserName = null;
            let workspaceId = null;

            try {
                const params = new URLSearchParams(window.location.search || '');
                areaId = params.get('area') || params.get('cell') || params.get('areaId') || params.get('cellId');
                areaLabel = params.get('areaLabel') || params.get('cellLabel') || params.get('label');
                stationId = params.get('station') || params.get('stationId');
                returnUrl = params.get('returnUrl') || null;
                mode = (params.get('mode') || '').toLowerCase() || null;
                roleHint = (params.get('role') || params.get('roleHint') || params.get('sessionRole') || '').toLowerCase() || null;
                plantUserId = params.get('userId') || null;
                plantUserName = params.get('userName') || null;
                workspaceId = params.get('workspaceId') || null;
                if (params.get('placeStations')) {
                    sessionContext._placeStationsRaw = params.get('placeStations');
                }
                if (params.get('source') === 'opshub') fromOpsHub = true;
                if (params.get('guest') === '1' && !roleHint) roleHint = 'operator';
            } catch (e) { /* ignore */ }

            try {
                const raw = sessionStorage.getItem('plantforge.context.v1');
                if (raw) {
                    const ctx = JSON.parse(raw);
                    if (ctx && ctx.schema === 'PlantContext.v1') {
                        fromOpsHub = fromOpsHub || ctx.source === 'opshub';
                        if (!areaId) {
                            areaId = ctx.hierarchy?.cellId || ctx.hierarchy?.areaId || null;
                        }
                        if (!areaLabel) {
                            areaLabel = ctx.labels?.cell || ctx.labels?.area || null;
                        }
                        if (!stationId) {
                            stationId = ctx.hierarchy?.stationId || null;
                        }
                        if (!returnUrl && typeof ctx.returnUrl === 'string') {
                            returnUrl = ctx.returnUrl;
                        }
                        if (!roleHint && ctx.roleHint) roleHint = String(ctx.roleHint).toLowerCase();
                        if (!plantUserId && ctx.userId) plantUserId = String(ctx.userId);
                        if (!plantUserName && ctx.userName) plantUserName = String(ctx.userName);
                        if (!workspaceId && ctx.workspaceId) workspaceId = String(ctx.workspaceId);
                        if (ctx.guest && !roleHint) roleHint = 'operator';
                    }
                }
            } catch (e) { /* ignore */ }

            // Also read PlantSession.v1 when present (same browser, Auth C1)
            try {
                const rawS = sessionStorage.getItem('plantforge.session.v1');
                if (rawS) {
                    const s = JSON.parse(rawS);
                    if (s && s.role && !roleHint) roleHint = String(s.role).toLowerCase();
                    if (s && s.userId && !plantUserId) plantUserId = String(s.userId);
                    if (s && s.displayName && !plantUserName) plantUserName = String(s.displayName);
                    if (s && s.guest && !roleHint) roleHint = 'operator';
                }
            } catch (e) { /* ignore */ }

            if (!areaId && !areaLabel) return false;

            // Prefer friendly OpsHub cell name when present
            const areaKey = ensureAreaRegistered(areaLabel || areaId);
            if (!areaKey) return false;

            sessionContext.areaId = areaKey;
            sessionContext.stationHint = stationId ? String(stationId).trim() : null;
            sessionContext.fromOpsHub = fromOpsHub || sessionContext.fromOpsHub;
            if (returnUrl) sessionContext.returnUrl = returnUrl;
            if (mode) sessionContext.mode = mode;
            if (roleHint) sessionContext.roleHint = roleHint;
            if (plantUserId) sessionContext.plantUserId = plantUserId;
            if (plantUserName) sessionContext.plantUserName = plantUserName;
            if (workspaceId) sessionContext.workspaceId = workspaceId;
            try { ensureOpsHomePlaceTree(); } catch (e) { /* ignore */ }
            // Operator / guest from hub → view mode when not explicitly capture
            if (
                sessionContext.fromOpsHub &&
                !sessionContext.mode &&
                (roleHint === 'operator' || roleHint === 'op' || roleHint === 'guest')
            ) {
                sessionContext.mode = 'view';
            }
            const dept = findDepartmentForArea(areaKey);
            sessionContext.departmentId = dept?.id || sessionContext.departmentId || 'opshub';
            saveSessionContext();
            try { updateOpsHubHomeCta(); } catch (e) { /* ignore */ }
            return true;
        }

        /** Primary home: access dashboard. OpsHub cell deep-link still opens the timer. Plant directory is OpsHome. */
        function showPrimaryHome(options = {}) {
            if (sessionContext.fromOpsHub && sessionContext.areaId) {
                showAreaTimerHome(options);
                return;
            }
            if (currentUser) {
                goToRoleHome();
                return;
            }
            openLoginPortal({ type: 'home' });
        }

        /**
         * Capture/timer home for sessionContext.areaId (OpsHub cell or map-selected area).
         * Does not require login (Phase 0 cold-open); create/export still gated.
         */
        function showAreaTimerHome(options = {}) {
            const { pushHistory = true, forceFresh = false } = options;
            if (!sessionContext.areaId) {
                if (goOpsHome()) return;
                switchView('login', { pushHistory: false });
                return;
            }

            ensureAreaRegistered(sessionContext.areaId);
            populateCaptureAreas();

            const onCapture = getCurrentView() === 'capture';
            const selExisting = document.getElementById('area-select')?.value;
            const sameArea = onCapture && selExisting === sessionContext.areaId;
            const hasWork = !!(captureStudyId || laps.length || cycleTimes.length || isRunning);

            if (forceFresh || !sameArea || !hasWork) {
                resetCaptureState();
                captureSessionReadOnly = false;
                captureOpenStudyDetailsOnShow = false;
                setWorkflowMode('elements');
            }

            switchView('capture', { pushHistory });
            populateCaptureAreas();
            const sel = document.getElementById('area-select');
            // Prefer OpsHub deep-link cell; do not overwrite with TT assignedCell when opened from hub
            if (sel && sessionContext.areaId) {
                if (areas.includes(sessionContext.areaId)) {
                    sel.value = sessionContext.areaId;
                } else {
                    // ensureAreaRegistered may have added it with a different casing
                    const match = areas.find((a) => areasMatch(a, sessionContext.areaId));
                    if (match) sel.value = match;
                }
            }
            // TMO/Facilitator cell lock only when NOT from OpsHub (standalone TT)
            if (
                !sessionContext.fromOpsHub &&
                (currentUser?.role === 'TMO' || currentUser?.role === 'FACILITATOR') &&
                currentUser.assignedCell
            ) {
                if (sel && areas.includes(currentUser.assignedCell)) sel.value = currentUser.assignedCell;
            }
            const st = document.getElementById('station-input');
            if (st) {
                if (sessionContext.stationHint && !st.value) {
                    st.value = sessionContext.stationHint;
                }
                // Keep station editable for OpsHub / TMO capture setup
                st.disabled = false;
                st.removeAttribute('readonly');
                st.classList.remove('opacity-60', 'cursor-not-allowed');
            }

            renderLaps();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
            updateCaptureContextChip();
            syncCaptureMetaReadOnly();
            updateSessionContextChip();
            updateHeaderBackButton('capture');
            try { renderOpsHomeStationsPanel(); } catch (e) { /* ignore */ }
        }

        function findDepartmentForArea(areaId) {
            if (!areaId || !shopLayout?.departments) return null;
            return shopLayout.departments.find(d => (d.areas || []).includes(areaId)) || null;
        }

        function getDepartmentById(deptId) {
            return shopLayout?.departments?.find(d => d.id === deptId) || null;
        }

        function countStudiesForArea(areaId) {
            if (!areaId) return 0;
            return studies.filter(s => studyMatchesArea(s, areaId)).length;
        }

        function getStudyStatus(study) {
            return study?.status || 'draft';
        }

        function getCompositeChildApprovalStatus(study) {
            if (getStudyType(study) !== 'composite' || !(study.childStudyRefs || []).length) {
                return { ok: true, missing: [], unapproved: [] };
            }
            const missing = [];
            const unapproved = [];
            normalizeChildStudyRefs(study.childStudyRefs).forEach(ref => {
                const child = resolveChildStudy(ref.studyId);
                if (!child) {
                    missing.push(ref);
                    return;
                }
                if (getStudyStatus(child) !== 'approved') {
                    unapproved.push({ ref, child, status: getStudyStatus(child) });
                }
            });
            return { ok: missing.length === 0 && unapproved.length === 0, missing, unapproved };
        }

        function formatCompositeApprovalBlockers(status) {
            const lines = ['Composite study cannot be submitted or approved until all linked sub-processes are approved.'];
            status.missing.forEach(ref => {
                lines.push(`• Missing study #${ref.studyId} (${ref.processLabel}) — fix or remove the link.`);
            });
            status.unapproved.forEach(({ ref, child, status: childStatus }) => {
                lines.push(`• "${ref.processLabel}" → "${child.studyName || 'Untitled'}" is ${childStatus.toUpperCase()} (must be APPROVED).`);
            });
            return lines.join('\n');
        }

        function canApproveStudy(user, study) {
            // Phase 2: single matrix — keep name for call sites / self-tests
            return can('approve', user, study);
        }

        function canRejectStudy(user, study) {
            return can('reject', user, study);
        }

        function renderWtlApprovalButtons(studyId, compact = false) {
            const study = studies.find(s => s.id === studyId);
            if (!study || !canApproveStudy(currentUser, study)) return '';
            const approveClass = compact
                ? 'px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold min-h-[44px]'
                : 'px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-semibold min-h-[44px]';
            const rejectClass = compact
                ? 'px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-semibold min-h-[44px]'
                : 'px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-2xl text-sm font-semibold min-h-[44px]';
            const approveLabel = '<i class="fa-solid fa-check mr-1" aria-hidden="true"></i>Approve';
            const rejectLabel = '<i class="fa-solid fa-xmark mr-1" aria-hidden="true"></i>Reject';
            return `<button type="button" onclick="approveStudy(${studyId}); event.stopImmediatePropagation();" class="${approveClass}" title="Approve study" aria-label="Approve study">${approveLabel}</button><button type="button" onclick="openRejectStudyModal(${studyId}); event.stopImmediatePropagation();" class="${rejectClass}" title="Reject study" aria-label="Reject study">${rejectLabel}</button>`;
        }

        function updateWtlReviewActions(study) {
            const panel = document.getElementById('wtl-review-actions');
            const buttons = document.getElementById('wtl-review-actions-buttons');
            if (!panel || !buttons) return;
            // Any approver (WTL / CI / Admin), not WTL-only
            if (study && can('approve', currentUser, study)) {
                panel.classList.remove('hidden');
                buttons.innerHTML = renderWtlApprovalButtons(study.id, false);
            } else {
                panel.classList.add('hidden');
                buttons.innerHTML = '';
            }
        }

        function getStudyStatusBadge(study) {
            const status = getStudyStatus(study);
            const styles = {
                draft: 'bg-zinc-800 text-zinc-400',
                submitted: 'bg-amber-900 text-amber-300',
                approved: 'bg-emerald-900 text-emerald-300'
            };
            return `<span class="text-xs px-2 py-0.5 rounded ${styles[status] || styles.draft}">${status.toUpperCase()}</span>`;
        }

        // ==================== 3. STORAGE & PERSISTENCE ====================
        function saveToStorage() {
            localStorage.setItem('timetrack_areas_v20', JSON.stringify(areas));
            localStorage.setItem('timetrack_studies_v20', JSON.stringify(studies));
            localStorage.setItem('timetrack_deleted_studies_v20', JSON.stringify(deletedStudies));
            localStorage.setItem('timetrack_users_v20', JSON.stringify(users));
            localStorage.setItem('timetrack_notifications_v20', JSON.stringify(notifications));
            localStorage.setItem('timetrack_density_v20', densityMode);
            if (shopLayout) saveShopLayout();
            saveRoleLabels();
            saveSessionContext();
            if (currentUser) {
                localStorage.setItem('timetrack_last_user_v20', JSON.stringify(currentUser));
            }
            syncOfflineDataToSw();
        }

        function normalizeCompanyBranding(raw) {
            if (!raw || typeof raw !== 'object') return { companyName: '', logoBase64: null };
            return {
                companyName: String(raw.companyName || '').trim(),
                logoBase64: raw.logoBase64 && typeof raw.logoBase64 === 'string' ? raw.logoBase64 : null
            };
        }

        function loadCompanyBranding() {
            try {
                const saved = localStorage.getItem(COMPANY_BRANDING_KEY);
                companyBranding = saved ? normalizeCompanyBranding(JSON.parse(saved)) : normalizeCompanyBranding(null);
            } catch (_) {
                companyBranding = normalizeCompanyBranding(null);
            }
        }

        function persistCompanyBranding() {
            companyBranding = normalizeCompanyBranding(companyBranding);
            localStorage.setItem(COMPANY_BRANDING_KEY, JSON.stringify(companyBranding));
        }

        function hasCompanyBranding() {
            return !!(companyBranding.companyName || companyBranding.logoBase64);
        }

        function syncCompanyBrandingFormUI() {
            const name = companyBranding.companyName || '';
            ['company-branding-name', 'manage-company-branding-name'].forEach(id => {
                const el = document.getElementById(id);
                if (el && el.value !== name) el.value = name;
            });
            [
                { preview: 'company-branding-logo-preview', img: 'company-branding-logo-img', remove: 'company-branding-logo-remove' },
                { preview: 'manage-company-branding-logo-preview', img: 'manage-company-branding-logo-img', remove: 'manage-company-branding-logo-remove' }
            ].forEach(({ preview, img, remove }) => {
                const previewEl = document.getElementById(preview);
                const imgEl = document.getElementById(img);
                const removeEl = document.getElementById(remove);
                const hasLogo = !!companyBranding.logoBase64;
                if (previewEl) previewEl.classList.toggle('hidden', !hasLogo);
                if (imgEl) imgEl.src = hasLogo ? companyBranding.logoBase64 : '';
                if (removeEl) removeEl.classList.toggle('hidden', !hasLogo);
            });
        }

        function onCompanyBrandingNameChange(sourceId) {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const inputId = typeof sourceId === 'string' ? sourceId : 'company-branding-name';
            const primary = document.getElementById(inputId);
            companyBranding.companyName = primary?.value?.trim() || '';
            syncCompanyBrandingFormUI();
            persistCompanyBranding();
        }

        function onCompanyLogoUpload(event) {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 800000) {
                showToast('Image is too large. Please use a logo under 800 KB to avoid filling browser storage.', 'warn');
                event.target.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                companyBranding.logoBase64 = reader.result;
                syncCompanyBrandingFormUI();
                persistCompanyBranding();
                showToast('Company logo saved');
            };
            reader.readAsDataURL(file);
            event.target.value = '';
        }

        function removeCompanyLogo() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            companyBranding.logoBase64 = null;
            syncCompanyBrandingFormUI();
            persistCompanyBranding();
            showToast('Company logo removed', 'info');
        }

        function buildStdDocBrandHeaderHtml() {
            const name = escapeStdDocHtml(companyBranding.companyName || '');
            const hasCustom = hasCompanyBranding();
            if (!hasCustom) {
                return `<header class="std-doc-brand">
                    <div class="std-doc-brand-mark">
                        <img src="${TT_LOGO_SRC}" alt="TimeTrack" class="std-doc-brand-logo" width="48" height="48">
                    </div>
                    <div class="std-doc-doc-type">Standardization Document</div>
                </header>`;
            }
            const companyLogo = companyBranding.logoBase64
                ? `<img src="${companyBranding.logoBase64}" alt="${name || 'Company logo'}" class="std-doc-company-logo" width="56" height="56">`
                : '';
            const companyNameHtml = name ? `<div class="std-doc-company-name">${name}</div>` : '';
            return `<header class="std-doc-brand std-doc-brand--company">
                <div class="std-doc-brand-company">${companyLogo}${companyNameHtml}</div>
                <div class="std-doc-brand-ns">
                    <img src="${TT_LOGO_SRC}" alt="TimeTrack" class="std-doc-brand-logo std-doc-brand-logo-tt" width="28" height="28">
                    <div class="std-doc-doc-type">Standardization Document</div>
                    <div class="std-doc-powered-by">Powered by TimeTrack</div>
                </div>
            </header>`;
        }

        function buildStdDocFooterHtml(generatedAt, lastUpdated) {
            const companyPrefix = companyBranding.companyName
                ? `${escapeStdDocHtml(companyBranding.companyName)} · `
                : '';
            return `<div class="std-doc-footer">${companyPrefix}Generated by TimeTrack v${APP_VERSION} · ${escapeStdDocHtml(generatedAt)}<br><span class="std-doc-footer-meta">Last updated · ${escapeStdDocHtml(lastUpdated)}</span></div>`;
        }

        function buildStdDocWiCompanyBarHtml() {
            if (!hasCompanyBranding()) return '';
            const name = escapeStdDocHtml(companyBranding.companyName || '');
            const logo = companyBranding.logoBase64
                ? `<img src="${companyBranding.logoBase64}" alt="" class="std-doc-wi-company-logo" width="24" height="24">`
                : '';
            return `<div class="std-doc-wi-company-bar">${logo}${name ? `<span>${name}</span>` : ''}</div>`;
        }

        // ==================== GUIDED TOUR ====================
        function getGuidedTourSteps() {
            const role = currentUser?.role;
            const newStudyTarget = role === 'ADMIN' ? '#tour-new-study-admin' : '#tour-new-study-tmo';
            return [
                {
                    id: 'welcome',
                    title: 'Welcome to TimeTrack',
                    body: 'A 10-step walkthrough of the core timing flow — create a study, define elements, record cycles, and save. Nothing is saved until you tap <strong>Save Draft</strong>.',
                    icon: 'fa-hand-sparkles',
                    center: true,
                    views: ['tmo-home', 'admin-home']
                },
                {
                    id: 'create-study',
                    title: 'Create a new study',
                    body: 'Start here. Next we\'ll open a <strong>practice capture screen</strong> so you can see the real timer and buttons highlighted.',
                    icon: 'fa-plus',
                    target: newStudyTarget,
                    views: ['tmo-home', 'admin-home']
                },
                {
                    id: 'capture-setup',
                    title: 'Study setup',
                    body: 'Set area, station, job name, allowance, and goals. Use <strong>Setup</strong> or the context chip — do this once before timing.',
                    icon: 'fa-sliders',
                    target: '#tour-study-setup, #capture-context-chip',
                    views: ['capture']
                },
                {
                    id: 'timer',
                    title: 'The main timer',
                    body: 'This is your stopwatch. Tap <strong>START</strong> to begin. <strong>Define Elements</strong> vs <strong>Time Cycles</strong> switches what the amber button does.',
                    icon: 'fa-stopwatch',
                    target: '#tour-timer-block',
                    alsoTarget: '#tour-mode-toggle',
                    views: ['capture']
                },
                {
                    id: 'elements',
                    title: 'Elements & observations',
                    body: 'Each row is a work element. Name tasks, classify VA/NNVA/Waste, and use the clock icon to record multiple observations for avg and std dev.',
                    icon: 'fa-list-check',
                    target: '#tour-elements-section',
                    views: ['capture']
                },
                {
                    id: 'lap-finalize',
                    title: 'Element Lap & Finalize',
                    body: 'While the timer runs: tap <strong>ELEMENT LAP</strong> after each task. On the <em>last</em> task, tap <strong>FINALIZE ELEMENTS</strong> — it records the final split and pauses cleanly.',
                    icon: 'fa-flag',
                    target: '#tour-capture-controls',
                    views: ['capture']
                },
                {
                    id: 'cycles',
                    title: 'Switch to Time Cycles',
                    body: 'After elements are defined, switch here. You\'ll record full cycle times using the element list you built.',
                    icon: 'fa-sync-alt',
                    target: '#mode-cycles',
                    views: ['capture']
                },
                {
                    id: 'record-cycle',
                    title: 'Record full cycles',
                    body: 'START the timer at cycle begin. At cycle end, tap <strong>RECORD CYCLE</strong> — the timer resets automatically for the next cycle.',
                    icon: 'fa-flag-checkered',
                    target: '#lap-btn',
                    views: ['capture']
                },
                {
                    id: 'save',
                    title: 'Save or submit',
                    body: 'When timing data exists, save a draft or submit for WTL approval. On phone, use the sticky <strong>SAVE DRAFT</strong> bar at the bottom.',
                    icon: 'fa-floppy-disk',
                    target: '#capture-finalize-save-btn, #finalize-section',
                    views: ['capture']
                },
                {
                    id: 'std-doc-help',
                    title: 'Std Doc & replay help',
                    body: 'From <strong>My Studies</strong>, tap the document icon for a printable PDF. Replay this tour via <strong>?</strong> in the header, or open the <strong>glossary</strong> (book icon) for term definitions.',
                    icon: 'fa-circle-question',
                    target: '#tour-std-doc-btn, #tour-studies-header, #tour-my-studies-card',
                    alsoTarget: '#header-help-btn, #header-glossary-btn',
                    views: ['studies', 'tmo-home', 'admin-home']
                }
            ];
        }

        function isGuidedTourCompleted() {
            return localStorage.getItem(GUIDED_TOUR_KEY) === '1';
        }

        function isGuidedTourTargetVisible(el) {
            if (!el || el.classList.contains('hidden')) return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 2 && rect.height > 2;
        }

        function resolveGuidedTourTarget(step) {
            if (!step?.target) return null;
            const selectors = step.target.split(',').map(s => s.trim());
            for (const sel of selectors) {
                const el = document.querySelector(sel);
                if (isGuidedTourTargetVisible(el)) return el;
            }
            if (step.alsoTarget) {
                const altSelectors = step.alsoTarget.split(',').map(s => s.trim());
                for (const sel of altSelectors) {
                    const alt = document.querySelector(sel);
                    if (isGuidedTourTargetVisible(alt)) return alt;
                }
            }
            return null;
        }

        function isGuidedTourViewMatch(step) {
            const view = getCurrentView();
            if (!step.views || !view) return !!step.center;
            return step.views.includes(view);
        }

        function closeGuidedTourOverlays() {
            closeStudyDetailsPanel();
            closeElementalModal();
            closeCaptureOverflowMenu();
            closeCaptureFinalizeOverflowMenu();
        }

        function ensureGuidedTourCaptureView() {
            return new Promise((resolve) => {
                closeGuidedTourOverlays();
                guidedTourDemoCapture = true;
                if (getCurrentView() === 'capture') {
                    resolve();
                    return;
                }
                captureOpenStudyDetailsOnShow = false;
                if (currentUser.role === 'ADMIN') startNewStudyAsAdmin();
                else startNewStudyAsTMO();
                requestAnimationFrame(() => requestAnimationFrame(resolve));
            });
        }

        function seedGuidedTourDemoState(stepId) {
            if (!guidedTourActive || !guidedTourDemoCapture) return;

            try {
                const needsElements = ['elements', 'lap-finalize', 'cycles', 'record-cycle', 'save'];
                const needsFinalized = ['cycles', 'record-cycle', 'save'];
                const needsCycles = ['save'];

                if (needsElements.includes(stepId) && laps.length === 0) {
                    laps.push({
                        number: 1,
                        name: 'Example: Pick parts',
                        split: 15000,
                        observations: [14500, 15500],
                        workType: 'regular',
                        ...defaultLapStdWorkFields()
                    });
                    laps.push({
                        number: 2,
                        name: 'Example: Assemble unit',
                        split: 22000,
                        observations: [],
                        workType: 'regular',
                        ...defaultLapStdWorkFields()
                    });
                }

                if (needsCycles.includes(stepId) && cycleTimes.length === 0) {
                    cycleTimes.push(48500);
                }

                if (['cycles', 'record-cycle', 'save'].includes(stepId)) {
                    setWorkflowMode('cycles');
                } else {
                    setWorkflowMode('elements');
                }

                elementsDefineFinalized = needsFinalized.includes(stepId);

                renderLaps();
                renderCycleObservations();
                updateStats();
                updateFinalizeSection();
                updateFinalizeElementsUI();
                updateCyclesComboTip();
            } catch (err) {
                console.error('Guided tour demo seed failed:', err);
            }
        }

        function prepareGuidedTourForStep(step) {
            if (!step) return Promise.resolve();
            guidedTourPreparing = true;
            closeGuidedTourOverlays();

            let prep = Promise.resolve();
            switch (step.id) {
                case 'welcome':
                case 'create-study':
                    if (!['tmo-home', 'admin-home'].includes(getCurrentView())) {
                        goToRoleHome();
                    }
                    break;
                case 'capture-setup':
                case 'timer':
                    prep = ensureGuidedTourCaptureView().then(() => {
                        setWorkflowMode('elements');
                        elementsDefineFinalized = false;
                        updateFinalizeElementsUI();
                    });
                    break;
                case 'elements':
                    prep = ensureGuidedTourCaptureView().then(() => seedGuidedTourDemoState('elements'));
                    break;
                case 'lap-finalize':
                    prep = ensureGuidedTourCaptureView().then(() => seedGuidedTourDemoState('lap-finalize'));
                    break;
                case 'cycles':
                    prep = ensureGuidedTourCaptureView().then(() => seedGuidedTourDemoState('cycles'));
                    break;
                case 'record-cycle':
                    prep = ensureGuidedTourCaptureView().then(() => seedGuidedTourDemoState('record-cycle'));
                    break;
                case 'save':
                    prep = ensureGuidedTourCaptureView().then(() => seedGuidedTourDemoState('save'));
                    break;
                case 'std-doc-help':
                    switchView('studies', { pushHistory: false });
                    renderStudiesList();
                    break;
                default:
                    break;
            }

            return prep.finally(() => {
                guidedTourPreparing = false;
            });
        }

        function cleanupGuidedTourDemoCapture() {
            if (!guidedTourDemoCapture) return;
            guidedTourDemoCapture = false;
            resetCaptureState();
            if (getCurrentView() === 'capture') {
                goToRoleHome();
            }
        }

        function isGuidedTourTargetInViewport(el, margin = 24) {
            const rect = el.getBoundingClientRect();
            return rect.top >= margin
                && rect.left >= margin
                && rect.bottom <= window.innerHeight - margin
                && rect.right <= window.innerWidth - margin;
        }

        function lockPageScrollForTour() {
            guidedTourScrollLockY = window.scrollY || document.documentElement.scrollTop || 0;
            document.documentElement.style.overflow = 'hidden';
            document.body.style.overflow = 'hidden';
            document.body.style.position = 'fixed';
            document.body.style.top = `-${guidedTourScrollLockY}px`;
            document.body.style.left = '0';
            document.body.style.right = '0';
            document.body.style.width = '100%';
        }

        function unlockPageScrollAfterTour() {
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
            document.body.style.position = '';
            document.body.style.top = '';
            document.body.style.left = '';
            document.body.style.right = '';
            document.body.style.width = '';
            window.scrollTo(0, guidedTourScrollLockY);
            document.documentElement.scrollLeft = 0;
            document.body.scrollLeft = 0;
            guidedTourScrollLockY = 0;
        }

        function resetHorizontalScrollContainers() {
            document.documentElement.scrollLeft = 0;
            document.body.scrollLeft = 0;
            document.querySelectorAll('.view, .overflow-x-auto').forEach((el) => {
                if (el.closest('#guided-tour-overlay')) return;
                el.scrollLeft = 0;
            });
        }

        function restoreMobilePageLayout() {
            unlockPageScrollAfterTour();
            resetHorizontalScrollContainers();
            window.scrollTo(0, 0);
            closeHeaderOverflowMenu();
            syncHeaderMobileLayout();
        }

        function getGuidedTourSafeInsets() {
            const root = getComputedStyle(document.documentElement);
            const parse = (prop) => parseInt(root.getPropertyValue(prop) || '0', 10) || 0;
            return {
                top: Math.max(12, parse('env(safe-area-inset-top)') + 8),
                bottom: Math.max(16, parse('env(safe-area-inset-bottom)') + 12),
                left: Math.max(8, parse('env(safe-area-inset-left)') + 8),
                right: Math.max(8, parse('env(safe-area-inset-right)') + 8)
            };
        }

        function isGuidedTourScrollLocked() {
            return document.body.style.position === 'fixed';
        }

        function applyGuidedTourVirtualScroll(deltaY) {
            if (!deltaY) return;
            guidedTourScrollLockY = Math.max(0, guidedTourScrollLockY + deltaY);
            document.body.style.top = `-${guidedTourScrollLockY}px`;
        }

        function scrollGuidedTourTargetIntoView(targetEl, margin = 24) {
            if (!targetEl) return;

            const nudgeIntoViewport = () => {
                if (isGuidedTourTargetInViewport(targetEl, margin)) return;
                const rect = targetEl.getBoundingClientRect();
                let adjust = 0;
                if (rect.top < margin) {
                    adjust = rect.top - margin;
                } else if (rect.bottom > window.innerHeight - margin) {
                    adjust = rect.bottom - (window.innerHeight - margin);
                }
                if (!adjust) return;
                if (isGuidedTourScrollLocked()) {
                    applyGuidedTourVirtualScroll(adjust);
                } else {
                    window.scrollBy({ top: adjust, left: 0, behavior: 'auto' });
                }
            };

            nudgeIntoViewport();
            if (isGuidedTourTargetInViewport(targetEl, margin)) return;

            let node = targetEl.parentElement;
            while (node && node !== document.body && node !== document.documentElement) {
                const style = getComputedStyle(node);
                const canScrollY = (style.overflowY === 'auto' || style.overflowY === 'scroll')
                    && node.scrollHeight > node.clientHeight + 1;
                if (canScrollY) {
                    const rect = targetEl.getBoundingClientRect();
                    const parentRect = node.getBoundingClientRect();
                    if (rect.top < parentRect.top + margin) {
                        node.scrollTop += rect.top - parentRect.top - margin;
                    } else if (rect.bottom > parentRect.bottom - margin) {
                        node.scrollTop += rect.bottom - parentRect.bottom + margin;
                    }
                    if (isGuidedTourTargetInViewport(targetEl, margin)) return;
                }
                node = node.parentElement;
            }

            if (!isGuidedTourScrollLocked()) {
                targetEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
            }
            nudgeIntoViewport();
        }

        function clampGuidedTourCardTop(desiredTop, cardH, safe) {
            const maxTop = window.innerHeight - cardH - safe.bottom;
            return Math.max(safe.top, Math.min(desiredTop, maxTop));
        }

        function applyGuidedTourCardPosition(card, topPx) {
            const safe = getGuidedTourSafeInsets();
            const cardH = card.offsetHeight || 220;
            const clamped = clampGuidedTourCardTop(topPx, cardH, safe);
            card.classList.remove('centered');
            card.classList.add('below-target', 'viewport-clamped');
            card.style.top = `${clamped}px`;
            card.style.bottom = 'auto';
            card.style.transform = 'none';
        }

        function centerGuidedTourCard(card) {
            const safe = getGuidedTourSafeInsets();
            const cardH = card.offsetHeight || 220;
            const centeredTop = (window.innerHeight - cardH) / 2;
            const maxTop = window.innerHeight - cardH - safe.bottom;
            if (maxTop <= safe.top) {
                card.classList.remove('centered', 'below-target', 'viewport-clamped');
                card.style.top = `${safe.top}px`;
                card.style.bottom = `${safe.bottom}px`;
                card.style.transform = 'none';
                return;
            }
            applyGuidedTourCardPosition(card, centeredTop);
        }

        function positionGuidedTourStep(step) {
            const card = document.getElementById('guided-tour-card');
            const spotlight = document.getElementById('guided-tour-spotlight');
            const actionHint = document.getElementById('guided-tour-action-hint');
            if (!card) return;

            const safe = getGuidedTourSafeInsets();
            const viewOk = isGuidedTourViewMatch(step);
            let targetEl = !step.center && viewOk ? resolveGuidedTourTarget(step) : null;

            if (targetEl) {
                scrollGuidedTourTargetIntoView(targetEl);
            }

            if (actionHint) {
                if (!targetEl && step.actionHint) {
                    actionHint.textContent = step.actionHint;
                    actionHint.classList.remove('hidden');
                } else {
                    actionHint.textContent = '';
                    actionHint.classList.add('hidden');
                }
            }

            card.classList.remove('viewport-clamped');

            if (targetEl && spotlight) {
                const pad = 10;
                const rect = targetEl.getBoundingClientRect();
                const visTop = Math.max(safe.top, rect.top);
                const visBottom = Math.min(window.innerHeight - safe.bottom, rect.bottom);
                const visLeft = Math.max(safe.left, rect.left);
                const visRight = Math.min(window.innerWidth - safe.right, rect.right);
                const top = Math.max(safe.top, visTop - pad);
                const left = Math.max(safe.left, visLeft - pad);
                const width = Math.max(24, Math.min(window.innerWidth - left - safe.right, visRight - visLeft + pad * 2));
                const height = Math.max(24, Math.min(window.innerHeight - top - safe.bottom, visBottom - visTop + pad * 2));
                spotlight.style.top = `${top}px`;
                spotlight.style.left = `${left}px`;
                spotlight.style.width = `${width}px`;
                spotlight.style.height = `${height}px`;
                spotlight.classList.add('visible');

                const cardH = card.offsetHeight || 220;
                const gap = 12;
                const spaceBelow = window.innerHeight - safe.bottom - rect.bottom;
                const spaceAbove = rect.top - safe.top;

                if (spaceBelow >= cardH + gap) {
                    applyGuidedTourCardPosition(card, rect.bottom + gap);
                } else if (spaceAbove >= cardH + gap) {
                    applyGuidedTourCardPosition(card, rect.top - cardH - gap);
                } else {
                    centerGuidedTourCard(card);
                }
            } else {
                if (spotlight) spotlight.classList.remove('visible');
                card.classList.remove('below-target', 'viewport-clamped');
                card.classList.add('centered');
                card.style.top = '';
                card.style.bottom = '';
                card.style.transform = '';
            }
        }

        function paintGuidedTourStep() {
            const overlay = document.getElementById('guided-tour-overlay');
            const card = document.getElementById('guided-tour-card');
            const steps = getGuidedTourSteps();
            if (!overlay || !card || guidedTourIndex < 0 || guidedTourIndex >= steps.length) {
                closeGuidedTour();
                return;
            }

            const step = steps[guidedTourIndex];
            const titleEl = document.getElementById('guided-tour-title');
            const bodyEl = document.getElementById('guided-tour-body');
            const labelEl = document.getElementById('guided-tour-step-label');
            const iconEl = document.getElementById('guided-tour-icon');
            const progressEl = document.getElementById('guided-tour-progress');
            const prevBtn = document.getElementById('guided-tour-prev-btn');
            const nextBtn = document.getElementById('guided-tour-next-btn');

            if (titleEl) titleEl.textContent = step.title;
            if (bodyEl) bodyEl.innerHTML = step.body;
            if (labelEl) labelEl.textContent = `STEP ${guidedTourIndex + 1} OF ${steps.length}`;
            if (iconEl) iconEl.innerHTML = `<i class="fa-solid ${step.icon || 'fa-circle-info'}"></i>`;
            if (progressEl) {
                progressEl.innerHTML = steps.map((_, i) =>
                    `<span class="guided-tour-dot${i === guidedTourIndex ? ' active' : ''}"></span>`
                ).join('');
            }
            if (prevBtn) {
                prevBtn.classList.toggle('hidden', guidedTourIndex === 0);
                prevBtn.disabled = guidedTourPreparing;
            }
            if (nextBtn) {
                nextBtn.textContent = guidedTourIndex === steps.length - 1 ? 'Done' : 'Next';
                nextBtn.disabled = guidedTourPreparing;
            }

            overlay.classList.add('active');
            lockPageScrollForTour();

            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    positionGuidedTourStep(step);
                    requestAnimationFrame(() => positionGuidedTourStep(step));
                });
            });
        }

        function renderGuidedTourStep(options = {}) {
            const { skipPrepare = false } = options;
            const steps = getGuidedTourSteps();
            if (guidedTourIndex < 0 || guidedTourIndex >= steps.length) {
                closeGuidedTour();
                return;
            }
            const step = steps[guidedTourIndex];
            const navGen = ++guidedTourNavGeneration;

            const finishPaint = () => {
                if (!guidedTourActive || navGen !== guidedTourNavGeneration) return;
                paintGuidedTourStep();
            };

            if (skipPrepare) {
                finishPaint();
                return;
            }

            prepareGuidedTourForStep(step)
                .then(finishPaint)
                .catch((err) => {
                    console.error('Guided tour prepare failed:', err);
                    finishPaint();
                });
        }

        function refreshGuidedTourIfActive() {
            if (!guidedTourActive || guidedTourPreparing) return;
            renderGuidedTourStep({ skipPrepare: true });
        }

        function startGuidedTour(resetIndex = true) {
            if (!currentUser || !['TMO', 'ADMIN'].includes(currentUser.role)) return;
            if (resetIndex) {
                guidedTourIndex = 0;
                guidedTourDemoCapture = false;
            }
            guidedTourActive = true;
            renderGuidedTourStep();
        }

        function replayGuidedTour() {
            if (!currentUser || !['TMO', 'ADMIN'].includes(currentUser.role)) return;
            closeManageModal();
            closeAdminHelpModal();
            closeAdminSettingsModal();
            closeGuidedTour();
            guidedTourDemoCapture = false;
            guidedTourIndex = 0;
            localStorage.removeItem(GUIDED_TOUR_KEY);
            guidedTourActive = true;
            const startTour = () => {
                if (!['tmo-home', 'admin-home'].includes(getCurrentView())) {
                    goToRoleHome();
                }
                setTimeout(() => renderGuidedTourStep(), 150);
            };
            setTimeout(startTour, 200);
        }

        function launchGuidedTourFromAdmin() {
            closeAdminHelpModal();
            closeManageModal();
            closeAdminSettingsModal();
            replayGuidedTour();
        }

        function nextGuidedTourStep() {
            const steps = getGuidedTourSteps();
            if (guidedTourIndex >= steps.length - 1) {
                completeGuidedTour();
                return;
            }
            guidedTourIndex++;
            renderGuidedTourStep();
        }

        function prevGuidedTourStep() {
            if (guidedTourIndex > 0) {
                guidedTourIndex--;
                renderGuidedTourStep();
            }
        }

        function skipGuidedTour() {
            completeGuidedTour();
        }

        function completeGuidedTour() {
            localStorage.setItem(GUIDED_TOUR_KEY, '1');
            cleanupGuidedTourDemoCapture();
            closeGuidedTour();
            if (currentUser && ['TMO', 'ADMIN'].includes(currentUser.role)) {
                goToRoleHome();
            }
            restoreMobilePageLayout();
            showToast('Tour complete — tap ? or the book icon anytime for help', 'info');
        }

        function closeGuidedTour() {
            guidedTourActive = false;
            const overlay = document.getElementById('guided-tour-overlay');
            const spotlight = document.getElementById('guided-tour-spotlight');
            const card = document.getElementById('guided-tour-card');
            if (overlay) overlay.classList.remove('active');
            if (spotlight) {
                spotlight.classList.remove('visible');
                spotlight.style.top = '';
                spotlight.style.left = '';
                spotlight.style.width = '';
                spotlight.style.height = '';
            }
            if (card) {
                card.classList.add('centered');
                card.classList.remove('below-target', 'viewport-clamped');
                card.style.top = '';
                card.style.bottom = '';
                card.style.transform = '';
                card.style.left = '';
                card.style.right = '';
            }
            unlockPageScrollAfterTour();
            resetHorizontalScrollContainers();
        }

        /** Console helper: auditMobileLayout() — run at 390px width after login */
        function auditMobileLayout() {
            const vw = window.innerWidth;
            const docW = document.documentElement.scrollWidth;
            const bodyW = document.body.scrollWidth;
            const pageOverflow = Math.max(docW, bodyW) > vw + 1;
            const views = [...document.querySelectorAll('.view')].filter(v => !v.classList.contains('hidden'));
            const viewIssues = views.map(v => ({
                id: v.id,
                scrollWidth: v.scrollWidth,
                overflows: v.scrollWidth > vw + 1
            })).filter(v => v.overflows);
            const header = document.getElementById('header-actions');
            const headerOverflow = header ? header.scrollWidth > vw * 0.55 : false;
            const modals = [...document.querySelectorAll('[id$="-modal"]')].filter(m => !m.classList.contains('hidden'));
            const result = {
                viewport: vw,
                documentScrollWidth: docW,
                pageLevelHorizontalScroll: pageOverflow,
                horizontalScrollLeft: document.documentElement.scrollLeft || document.body.scrollLeft || 0,
                visibleViewOverflows: viewIssues,
                headerActionsWide: headerOverflow,
                openModals: modals.map(m => m.id),
                tourActive: guidedTourActive
            };
            console.table(result.visibleViewOverflows);
            console.log('auditMobileLayout:', result);
            return result;
        }
        window.auditMobileLayout = auditMobileLayout;

        function maybeAutoStartGuidedTour() {
            if (!currentUser || !['TMO', 'ADMIN'].includes(currentUser.role)) return;
            if (isGuidedTourCompleted() || guidedTourActive) return;
            setTimeout(() => startGuidedTour(true), 700);
        }

        /** Console self-test: await selfTestGuidedTourSteps() after login */
        async function selfTestGuidedTourSteps() {
            if (!currentUser || !['TMO', 'ADMIN'].includes(currentUser.role)) {
                console.warn('selfTestGuidedTourSteps: log in as TMO or Admin first');
                return false;
            }
            const steps = getGuidedTourSteps();
            const saved = {
                index: guidedTourIndex,
                active: guidedTourActive,
                demo: guidedTourDemoCapture
            };
            const results = [];
            guidedTourActive = true;
            for (let i = 0; i < steps.length; i++) {
                guidedTourIndex = i;
                try {
                    await prepareGuidedTourForStep(steps[i]);
                    const target = resolveGuidedTourTarget(steps[i]);
                    results.push({
                        step: i + 1,
                        id: steps[i].id,
                        ok: true,
                        view: getCurrentView(),
                        hasTarget: !!target || !!steps[i].center
                    });
                } catch (err) {
                    results.push({ step: i + 1, id: steps[i].id, ok: false, error: String(err) });
                }
            }
            guidedTourIndex = saved.index;
            guidedTourActive = saved.active;
            guidedTourDemoCapture = saved.demo;
            const allOk = results.every(r => r.ok);
            console.table(results);
            console.log(allOk ? 'Guided tour self-test PASSED' : 'Guided tour self-test FAILED');
            return allOk;
        }
        window.selfTestGuidedTourSteps = selfTestGuidedTourSteps;

        /** P2 self-test: pure standard-time math */
        function selfTestStandardTimeMath() {
            const cases = [
                { avg: 10000, pct: 12, expect: 11200 },
                { avg: 0, pct: 12, expect: 0 },
                { avg: 5000, pct: 0, expect: 5000 }
            ];
            const results = cases.map((c, i) => ({
                case: i + 1,
                ok: getStandardTime(c.avg, c.pct) === c.expect,
                got: getStandardTime(c.avg, c.pct),
                expect: c.expect
            }));
            return { name: 'standardTimeMath', pass: results.every(r => r.ok), results };
        }

        /** P2 self-test: observation stats */
        function selfTestCalculateStats() {
            const empty = calculateStats([]);
            const sample = calculateStats([10000, 12000, 14000]);
            const results = [
                { case: 'empty', ok: empty.count === 0 && empty.avg === 0 },
                { case: 'avg', ok: sample.avg === 12000 },
                { case: 'minmax', ok: sample.min === 10000 && sample.max === 14000 }
            ];
            return { name: 'calculateStats', pass: results.every(r => r.ok), results };
        }

        /** P2 self-test: WTL approval guards (restores live state) */
        function selfTestCanApproveStudy() {
            const saved = { users: users.slice(), studies: studies.slice() };
            try {
                const wtl = { role: 'WTL', name: 'WTL_TEST', assignedCells: ['ASM02'] };
                const study = { id: 9001, status: 'submitted', area: 'ASM02', childStudyRefs: [] };
                const results = [
                    { case: 'wtl matching area', ok: canApproveStudy(wtl, study) === true },
                    { case: 'wtl wrong area', ok: canApproveStudy({ ...wtl, assignedCells: ['ASM05'] }, study) === false },
                    { case: 'draft blocked', ok: canApproveStudy(wtl, { ...study, status: 'draft' }) === false },
                    { case: 'operator blocked', ok: canApproveStudy({ role: 'OPERATOR', name: 'OP' }, study) === false }
                ];
                return { name: 'canApproveStudy', pass: results.every(r => r.ok), results };
            } finally {
                users = saved.users;
                studies = saved.studies;
            }
        }

        /** Phase 2: central can() matrix (role ids + soft-alias WTL=Manager labels only) */
        function selfTestCanApi() {
            const wtl = { role: 'WTL', name: 'WTL_TEST', assignedCells: ['ASM02'] };
            const ci = { role: 'CI', name: 'CI_TEST' };
            const admin = { role: 'ADMIN', name: 'ADMIN_TEST' };
            const tmo = { role: 'TMO', name: 'TMO_TEST', assignedCell: 'ASM02' };
            const fac = { role: 'FACILITATOR', name: 'FAC_TEST', assignedCell: 'ASM02' };
            const op = { role: 'OPERATOR', name: 'OP_TEST' };
            const submitted = { id: 9101, status: 'submitted', area: 'ASM02', ownerCell: 'ASM02', childStudyRefs: [] };
            const approved = { id: 9102, status: 'approved', area: 'ASM02', ownerCell: 'ASM02', childStudyRefs: [] };
            const draft = { id: 9103, status: 'draft', area: 'ASM02', ownerCell: 'ASM02', childStudyRefs: [] };
            const otherArea = { id: 9104, status: 'submitted', area: 'ASM05', ownerCell: 'ASM05', childStudyRefs: [] };
            const results = [
                { case: 'facilitator cannot approve', ok: can('approve', fac, submitted) === false },
                { case: 'tmo cannot approve', ok: can('approve', tmo, submitted) === false },
                { case: 'wtl approve scoped', ok: can('approve', wtl, submitted) === true },
                { case: 'wtl approve wrong area', ok: can('approve', wtl, otherArea) === false },
                { case: 'ci approve any', ok: can('approve', ci, otherArea) === true },
                { case: 'admin approve', ok: can('approve', admin, submitted) === true },
                { case: 'tmo create', ok: can('createStudy', tmo) === true },
                { case: 'operator no create', ok: can('createStudy', op) === false },
                { case: 'tmo edit own cell', ok: can('editStudy', tmo, draft) === true },
                { case: 'tmo no edit other cell', ok: can('editStudy', tmo, otherArea) === false },
                { case: 'wtl delete scoped', ok: can('deleteStudy', wtl, draft) === true },
                { case: 'tmo delete own', ok: can('deleteStudy', tmo, draft) === true },
                { case: 'exportReleased approved wtl', ok: can('exportReleased', wtl, approved) === true },
                { case: 'exportReleased draft blocked', ok: can('exportReleased', wtl, draft) === false },
                { case: 'exportReleased tmo blocked', ok: can('exportReleased', tmo, approved) === false },
                { case: 'settings admin only', ok: can('openSettings', admin) === true && can('openSettings', tmo) === false },
                { case: 'canApproveStudy delegates', ok: canApproveStudy(wtl, submitted) === can('approve', wtl, submitted) },
                { case: 'reject mirrors approve', ok: can('reject', wtl, submitted) === can('approve', wtl, submitted) }
            ];
            return { name: 'canApi', pass: results.every(r => r.ok), results };
        }

        /** P2 self-test: toast types render with expected styles */
        function selfTestToastTypes() {
            const types = ['success', 'info', 'warn', 'error'];
            const results = types.map((type) => {
                showToast(`P2 toast probe: ${type}`, type);
                const el = document.getElementById('stdwork-toast');
                const style = TOAST_STYLES[type] || '';
                const ok = !!el && style.split(' ').every(cls => el.className.includes(cls));
                return { case: type, ok };
            });
            return { name: 'toastTypes', pass: results.every(r => r.ok), results };
        }

        /** P2 self-test: SW shell must not cache legacy v3 pairs */
        async function selfTestSwShellAssets() {
            if (!('serviceWorker' in navigator)) {
                return { name: 'swShellAssets', pass: true, skipped: true, results: [] };
            }
            try {
                const res = await fetch('./sw.js', { cache: 'no-store' });
                const text = await res.text();
                const legacy = [];
                const results = legacy.map((asset) => ({
                    case: asset,
                    ok: !text.includes(asset)
                }));
                const hasV4 = text.includes('TimeTrackv4.html') && text.includes('timetrack-v4.js');
                results.push({ case: 'v4 shell present', ok: hasV4 });
                return { name: 'swShellAssets', pass: results.every(r => r.ok), results };
            } catch (err) {
                return { name: 'swShellAssets', pass: false, error: String(err), results: [] };
            }
        }

        /** Console runner: await selfTestP2() */
        async function selfTestP2() {
            const suites = [
                selfTestStandardTimeMath(),
                selfTestCalculateStats(),
                selfTestCanApproveStudy(),
                selfTestCanApi(),
                selfTestToastTypes(),
                await selfTestSwShellAssets()
            ];
            suites.forEach((suite) => console.table(suite.results));
            const allOk = suites.every(s => s.pass || s.skipped);
            console.log(allOk ? 'P2 self-tests PASSED' : 'P2 self-tests FAILED', suites);
            return { pass: allOk, suites };
        }
        window.selfTestP2 = selfTestP2;
        window.selfTestStandardTimeMath = selfTestStandardTimeMath;
        window.selfTestCalculateStats = selfTestCalculateStats;
        window.selfTestCanApproveStudy = selfTestCanApproveStudy;
        window.selfTestCanApi = selfTestCanApi;
        window.selfTestToastTypes = selfTestToastTypes;
        window.selfTestSwShellAssets = selfTestSwShellAssets;
        window.can = can;
        window.canDenialReason = canDenialReason;

        /** Console audit: await auditGuidedTourLayout() at 390px width after login */
        async function auditGuidedTourLayout() {
            if (!currentUser || !['TMO', 'ADMIN'].includes(currentUser.role)) {
                console.warn('auditGuidedTourLayout: log in as TMO or Admin first');
                return null;
            }
            const steps = getGuidedTourSteps();
            const saved = {
                index: guidedTourIndex,
                active: guidedTourActive,
                demo: guidedTourDemoCapture,
                scrollY: guidedTourScrollLockY
            };
            const safe = getGuidedTourSafeInsets();
            const results = [];
            guidedTourActive = true;

            for (let i = 0; i < steps.length; i++) {
                guidedTourIndex = i;
                const step = steps[i];
                await prepareGuidedTourForStep(step);
                paintGuidedTourStep();
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

                const card = document.getElementById('guided-tour-card');
                const nextBtn = document.getElementById('guided-tour-next-btn');
                const skipBtn = card?.querySelector('button[onclick="skipGuidedTour()"]');
                const cardRect = card?.getBoundingClientRect();
                const nextRect = nextBtn?.getBoundingClientRect();
                const skipRect = skipBtn?.getBoundingClientRect();
                const targetEl = step.center ? null : resolveGuidedTourTarget(step);
                const targetRect = targetEl?.getBoundingClientRect();

                const footerInView = nextRect
                    && nextRect.bottom <= window.innerHeight - safe.bottom + 1
                    && nextRect.top >= safe.top - 1;
                const skipInView = skipRect
                    && skipRect.bottom <= window.innerHeight - safe.bottom + 1
                    && skipRect.top >= safe.top - 1;
                const cardInView = cardRect
                    && cardRect.top >= safe.top - 1
                    && cardRect.bottom <= window.innerHeight - safe.bottom + 1;
                const targetVisible = step.center || (targetRect
                    && targetRect.bottom > safe.top
                    && targetRect.top < window.innerHeight - safe.bottom);

                results.push({
                    step: i + 1,
                    id: step.id,
                    view: getCurrentView(),
                    cardInView,
                    footerInView,
                    skipInView,
                    targetVisible,
                    pass: cardInView && footerInView && skipInView && targetVisible
                });
            }

            closeGuidedTour();
            guidedTourIndex = saved.index;
            guidedTourActive = saved.active;
            guidedTourDemoCapture = saved.demo;
            guidedTourScrollLockY = saved.scrollY;

            const failed = results.filter((r) => !r.pass);
            console.table(results);
            if (failed.length) {
                console.warn('auditGuidedTourLayout FAILED steps:', failed.map((r) => r.step));
            } else {
                console.log('auditGuidedTourLayout PASSED all steps');
            }
            return { results, pass: failed.length === 0 };
        }
        window.auditGuidedTourLayout = auditGuidedTourLayout;

        function loadFromStorage() {
            loadCompanyBranding();
            loadSecuritySettings();
            loadNotificationSettings();
            loadIntegrationSettings();
            loadNotificationPrefs();
            loadRoleLabels();
            loadSessionContext();

            function safeParse(raw, fallback, label) {
                if (!raw) return fallback;
                try {
                    return JSON.parse(raw);
                } catch (e) {
                    console.warn(`TimeTrack: corrupt localStorage (${label}) — using defaults`, e);
                    return fallback;
                }
            }

            const savedAreas = localStorage.getItem('timetrack_areas_v20');
            const savedStudies = localStorage.getItem('timetrack_studies_v20');
            const savedDeleted = localStorage.getItem('timetrack_deleted_studies_v20');
            const savedUsers = localStorage.getItem('timetrack_users_v20');
            const savedNotifications = localStorage.getItem('timetrack_notifications_v20');
            const savedDensity = localStorage.getItem('timetrack_density_v20');
            const lastUser = localStorage.getItem('timetrack_last_user_v20');

            const parsedAreas = safeParse(savedAreas, null, 'areas');
            if (Array.isArray(parsedAreas)) areas = parsedAreas;

            loadShopLayout(); // merges layout areas into areas[]

            const parsedStudies = safeParse(savedStudies, null, 'studies');
            if (Array.isArray(parsedStudies)) {
                studies = parsedStudies.map(s => normalizeStudyComposition({
                    ...s,
                    status: s.status || 'draft'
                }));
            }
            const parsedDeleted = safeParse(savedDeleted, null, 'deletedStudies');
            if (Array.isArray(parsedDeleted)) deletedStudies = parsedDeleted;
            const parsedUsers = safeParse(savedUsers, null, 'users');
            if (Array.isArray(parsedUsers)) users = parsedUsers;
            const parsedNotifications = safeParse(savedNotifications, null, 'notifications');
            if (Array.isArray(parsedNotifications)) notifications = parsedNotifications;
            if (savedDensity && typeof savedDensity === 'string') densityMode = savedDensity;
            const parsedLastUser = safeParse(lastUser, null, 'lastUser');
            if (parsedLastUser && typeof parsedLastUser === 'object') currentUser = parsedLastUser;

            // Seed default TMOs if none exist
            if (!users || users.length === 0) {
                users = [];
                const baseAreas = areas.length ? areas : ["ASM02", "ASM05", "ASM07", "ASM11", "ASM55"];
                baseAreas.forEach((area, idx) => {
                    users.push({
                        id: Date.now() + idx,
                        name: 'TMO' + area.replace(/\D/g, '').padStart(2, '0'),
                        role: 'TMO',
                        assignedCell: area
                    });
                });
            }

            pruneOldNotifications();
        }

        // ==================== 3b. STUDY COMPOSITION (v3.4.4) ====================
        function getStudyType(study) {
            return study?.studyType === 'composite' ? 'composite' : 'atomic';
        }

        function resolveChildStudy(studyId) {
            const id = Number(studyId);
            return studies.find(s => s.id === id) || null;
        }

        function normalizeChildStudyRefs(refs) {
            if (!Array.isArray(refs)) return [];
            return refs
                .map((ref, idx) => {
                    const studyId = Number(ref?.studyId);
                    if (!studyId) return null;
                    const child = resolveChildStudy(studyId);
                    return {
                        studyId,
                        processLabel: (ref?.processLabel || '').trim() || (child?.studyName || 'Sub-process'),
                        order: Number.isFinite(ref?.order) ? ref.order : idx
                    };
                })
                .filter(Boolean)
                .sort((a, b) => a.order - b.order)
                .map((ref, idx) => ({ ...ref, order: idx }));
        }

        function normalizeStudyComposition(study) {
            const childStudyRefs = normalizeChildStudyRefs(study.childStudyRefs || []);
            const scadaMapping = normalizeScadaMapping(study.scadaMapping);
            return {
                ...study,
                childStudyRefs,
                studyType: childStudyRefs.length > 0 ? 'composite' : 'atomic',
                ...(scadaMapping ? { scadaMapping } : {})
            };
        }

        function getStudiesReferencing(studyId) {
            const id = Number(studyId);
            return studies.filter(s => (s.childStudyRefs || []).some(r => Number(r.studyId) === id));
        }

        function getBrokenChildRefs(study) {
            return (study?.childStudyRefs || []).filter(r => !resolveChildStudy(r.studyId));
        }

        function validateChildStudyRefs(refs, parentId) {
            const errors = [];
            const normalized = normalizeChildStudyRefs(refs);
            const seen = new Set();
            normalized.forEach(ref => {
                if (parentId && ref.studyId === Number(parentId)) {
                    errors.push('A study cannot link to itself.');
                }
                if (seen.has(ref.studyId)) {
                    errors.push('Duplicate linked study.');
                }
                seen.add(ref.studyId);
                const child = resolveChildStudy(ref.studyId);
                if (!child) {
                    errors.push(`Linked study #${ref.studyId} not found.`);
                    return;
                }
                if (getStudyType(child) === 'composite') {
                    errors.push(`"${child.studyName}" is composite — only atomic studies can be linked in this release.`);
                }
            });
            return { ok: errors.length === 0, errors, normalized };
        }

        function getCompositeBadge(study) {
            const count = (study?.childStudyRefs || []).length;
            if (!count) return '';
            return `<span class="text-xs px-2 py-0.5 rounded bg-violet-900 text-violet-300">COMPOSITE · ${count} process${count === 1 ? '' : 'es'}</span>`;
        }

        function persistCaptureChildRefs() {
            if (isReadOnlyMode() || !captureStudyId) return;
            const study = studies.find(s => s.id === captureStudyId);
            if (!study) return;
            study.childStudyRefs = normalizeChildStudyRefs(captureChildStudyRefs);
            study.studyType = study.childStudyRefs.length > 0 ? 'composite' : 'atomic';
            saveToStorage();
        }

        function updateLinkStudiesButtonVisibility() {
            const btn = document.getElementById('link-studies-btn');
            if (!btn) return;
            const canEdit = !isReadOnlyMode();
            const hasCandidates = studies.some(s =>
                s.id !== captureStudyId && getStudyType(s) === 'atomic' &&
                !captureChildStudyRefs.some(r => Number(r.studyId) === s.id)
            );
            btn.classList.toggle('hidden', !(canEdit && hasCandidates));
            btn.classList.toggle('flex', canEdit && hasCandidates);
        }

        const LINKED_STUDIES_COLLAPSED_KEY = 'timetrack_linked_studies_collapsed_v21';
        const PERIODIC_WORK_COLLAPSED_KEY = 'timetrack_periodic_collapsed_v21';

        function syncLinkedStudiesCollapseIcon(expanded) {
            const iconWrap = document.getElementById('linked-studies-collapse-icon');
            if (!iconWrap) return;
            const icon = iconWrap.querySelector('i');
            if (!icon) return;
            icon.classList.toggle('fa-chevron-down', !expanded);
            icon.classList.toggle('fa-chevron-up', expanded);
        }

        function isLinkedStudiesExpanded() {
            return localStorage.getItem(LINKED_STUDIES_COLLAPSED_KEY) === '0';
        }

        function toggleLinkedStudiesSection(forceExpand) {
            const section = document.getElementById('linked-studies-section');
            if (!section) return;
            const expand = forceExpand === true ? true : forceExpand === false ? false : !isLinkedStudiesExpanded();
            localStorage.setItem(LINKED_STUDIES_COLLAPSED_KEY, expand ? '0' : '1');
            section.classList.toggle('hidden', !expand);
            syncLinkedStudiesCollapseIcon(expand);
        }

        function initLinkedStudiesCollapse() {
            const section = document.getElementById('linked-studies-section');
            if (!section) return;
            const expanded = isLinkedStudiesExpanded();
            section.classList.add('hidden');
            syncLinkedStudiesCollapseIcon(expanded);
        }

        function renderLinkedStudiesPanel() {
            const section = document.getElementById('linked-studies-section');
            const list = document.getElementById('linked-studies-list');
            const chip = document.getElementById('linked-studies-chip');
            const chipText = document.getElementById('linked-studies-chip-text');
            if (!section || !list) return;

            const canEdit = !isReadOnlyMode();
            const refs = normalizeChildStudyRefs(captureChildStudyRefs);
            const hasRefs = refs.length > 0;

            if (chip) chip.classList.toggle('hidden', !hasRefs);
            if (chipText) {
                if (!hasRefs) {
                    chipText.textContent = '';
                } else {
                    const { localMs, linkedMs, totalMs } = getCaptureWACTBreakdown();
                    let summary = `${refs.length} linked`;
                    if (totalMs > 0) {
                        summary += ` · WACT ${formatTime(totalMs)}`;
                        if (linkedMs > 0) summary += ` (${formatTime(localMs)} + ${formatTime(linkedMs)})`;
                    }
                    chipText.textContent = summary;
                }
            }

            section.classList.toggle('hidden', !hasRefs || !isLinkedStudiesExpanded());

            list.innerHTML = '';
            if (!hasRefs) return;

            const canReorder = canEdit && refs.length > 1;

            refs.forEach((ref, index) => {
                const child = resolveChildStudy(ref.studyId);
                const row = document.createElement('div');
                row.className = 'linked-study-row bg-zinc-950 border border-zinc-700 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3';
                row.dataset.refIndex = String(index);

                if (canReorder) {
                    row.draggable = true;
                    row.addEventListener('dragstart', (e) => {
                        linkedStudyDragIndex = index;
                        row.classList.add('linked-study-dragging');
                        e.dataTransfer.effectAllowed = 'move';
                    });
                    row.addEventListener('dragend', () => {
                        row.classList.remove('linked-study-dragging');
                        linkedStudyDragIndex = null;
                    });
                    row.addEventListener('dragover', (e) => {
                        if (linkedStudyDragIndex == null || linkedStudyDragIndex === index) return;
                        e.preventDefault();
                        row.classList.add('linked-study-drag-over');
                    });
                    row.addEventListener('dragleave', () => row.classList.remove('linked-study-drag-over'));
                    row.addEventListener('drop', (e) => {
                        e.preventDefault();
                        row.classList.remove('linked-study-drag-over');
                        if (linkedStudyDragIndex != null && linkedStudyDragIndex !== index) {
                            moveChildStudyRef(linkedStudyDragIndex, index);
                        }
                        linkedStudyDragIndex = null;
                    });
                }

                if (canReorder) {
                    const reorder = document.createElement('div');
                    reorder.className = 'flex sm:flex-col gap-1 shrink-0';
                    if (index > 0) {
                        const upBtn = document.createElement('button');
                        upBtn.type = 'button';
                        upBtn.className = 'px-2 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs min-h-[44px] min-w-[44px]';
                        upBtn.title = 'Move process up';
                        upBtn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
                        upBtn.onclick = () => moveChildStudyRefByDelta(index, -1);
                        reorder.appendChild(upBtn);
                    }
                    if (index < refs.length - 1) {
                        const downBtn = document.createElement('button');
                        downBtn.type = 'button';
                        downBtn.className = 'px-2 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs min-h-[44px] min-w-[44px]';
                        downBtn.title = 'Move process down';
                        downBtn.innerHTML = '<i class="fa-solid fa-chevron-down"></i>';
                        downBtn.onclick = () => moveChildStudyRefByDelta(index, 1);
                        reorder.appendChild(downBtn);
                    }
                    const grip = document.createElement('div');
                    grip.className = 'hidden sm:flex items-center justify-center text-zinc-500 px-1 min-h-[44px] cursor-grab';
                    grip.title = 'Drag to reorder';
                    grip.innerHTML = '<i class="fa-solid fa-grip-vertical"></i>';
                    reorder.appendChild(grip);
                    row.appendChild(reorder);
                }

                if (!child) {
                    const missing = document.createElement('div');
                    missing.className = 'flex-1 min-w-0';
                    missing.innerHTML = `<div class="text-sm font-semibold text-red-400">Missing study #${ref.studyId}</div><div class="text-xs text-zinc-500">${escapeHtml(ref.processLabel)} — link broken</div>`;
                    row.appendChild(missing);
                    if (canEdit) {
                        const rm = document.createElement('button');
                        rm.className = 'px-3 py-2 bg-red-900/60 hover:bg-red-600 text-red-300 rounded-2xl text-xs min-h-[44px]';
                        rm.title = 'Remove broken link';
                        rm.innerHTML = '<i class="fa-solid fa-unlink"></i>';
                        rm.onclick = () => removeChildStudyRef(index);
                        row.appendChild(rm);
                    }
                } else {
                    const left = document.createElement('div');
                    left.className = 'flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2';

                    if (canEdit) {
                        const labelInput = document.createElement('input');
                        labelInput.type = 'text';
                        labelInput.value = ref.processLabel;
                        labelInput.placeholder = 'Process label';
                        labelInput.className = 'w-full bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded-xl px-3 py-2 text-sm min-h-[44px]';
                        labelInput.onchange = () => updateChildStudyRefLabel(index, labelInput.value);
                        left.appendChild(labelInput);
                    } else {
                        const labelSpan = document.createElement('div');
                        labelSpan.className = 'font-semibold text-sm';
                        labelSpan.textContent = ref.processLabel;
                        left.appendChild(labelSpan);
                    }

                    const meta = document.createElement('div');
                    meta.className = 'text-xs text-zinc-400 sm:pt-2';
                    const wact = getStudyLocalWACT(child);
                    const wactLabel = wact > 0 ? formatTime(wact) : '—';
                    const childStatus = getStudyStatus(child);
                    const statusNote = childStatus === 'approved' ? '' : ` · ${childStatus.toUpperCase()}`;
                    meta.textContent = `${child.studyName} · ${child.area || ''}${child.station ? ' • ' + child.station : ''} · ${child.laps?.length || 0} el · WACT ${wactLabel}${statusNote}`;
                    if (childStatus !== 'approved') meta.classList.add('text-amber-400');
                    left.appendChild(meta);
                    row.appendChild(left);

                    const actions = document.createElement('div');
                    actions.className = 'flex gap-2 shrink-0';
                    const openBtn = document.createElement('button');
                    openBtn.className = 'px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-2xl text-xs min-h-[44px]';
                    openBtn.textContent = 'Open';
                    openBtn.onclick = () => openLinkedStudy(child.id);
                    actions.appendChild(openBtn);
                    if (canEdit && workflowMode === 'elements') {
                        const importBtn = document.createElement('button');
                        importBtn.className = 'px-3 py-2 bg-violet-900/60 hover:bg-violet-700 text-violet-200 rounded-2xl text-xs min-h-[44px] whitespace-nowrap';
                        importBtn.textContent = 'Import names';
                        importBtn.title = 'Append element names as a process block (observations are not copied)';
                        importBtn.onclick = () => importStudyAsProcessBlock(child.id, ref.processLabel);
                        actions.appendChild(importBtn);
                    }
                    if (canEdit) {
                        const rm = document.createElement('button');
                        rm.className = 'px-3 py-2 bg-red-900/60 hover:bg-red-600 text-red-300 rounded-2xl text-xs min-h-[44px]';
                        rm.title = 'Remove link';
                        rm.innerHTML = '<i class="fa-solid fa-unlink"></i>';
                        rm.onclick = () => removeChildStudyRef(index);
                        actions.appendChild(rm);
                    }
                    row.appendChild(actions);
                }
                list.appendChild(row);
            });
        }

        function updateChildStudyRefLabel(index, value) {
            if (isReadOnlyMode() || !captureChildStudyRefs[index]) return;
            captureChildStudyRefs[index].processLabel = (value || '').trim() || captureChildStudyRefs[index].processLabel;
            persistCaptureChildRefs();
        }

        function addChildStudyRef(studyId, processLabel) {
            if (isReadOnlyMode()) return;
            const validation = validateChildStudyRefs(
                [...captureChildStudyRefs, { studyId, processLabel, order: captureChildStudyRefs.length }],
                captureStudyId
            );
            if (!validation.ok) {
                showToast(validation.errors, 'warn');
                return;
            }
            const wasEmpty = captureChildStudyRefs.length === 0;
            captureChildStudyRefs = validation.normalized;
            persistCaptureChildRefs();
            renderLinkedStudiesPanel();
            updateLinkStudiesButtonVisibility();
            if (wasEmpty && captureChildStudyRefs.length > 0) toggleLinkedStudiesSection(true);
            refreshTAKT();
        }

        function removeChildStudyRef(index) {
            if (isReadOnlyMode()) return;
            captureChildStudyRefs.splice(index, 1);
            captureChildStudyRefs = normalizeChildStudyRefs(captureChildStudyRefs);
            persistCaptureChildRefs();
            renderLinkedStudiesPanel();
            updateLinkStudiesButtonVisibility();
            refreshTAKT();
        }

        function moveChildStudyRef(fromIndex, toIndex) {
            if (isReadOnlyMode()) return;
            if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
            if (fromIndex >= captureChildStudyRefs.length || toIndex >= captureChildStudyRefs.length) return;
            const [item] = captureChildStudyRefs.splice(fromIndex, 1);
            captureChildStudyRefs.splice(toIndex, 0, item);
            captureChildStudyRefs = normalizeChildStudyRefs(captureChildStudyRefs);
            persistCaptureChildRefs();
            renderLinkedStudiesPanel();
            refreshTAKT();
        }

        function moveChildStudyRefByDelta(index, delta) {
            moveChildStudyRef(index, index + delta);
        }

        function openLinkedStudy(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            const canEdit = can('editStudy', currentUser, study);
            loadStudyIntoCapture(studyId, canEdit);
        }

        function openLinkStudiesModal() {
            if (isReadOnlyMode()) return;
            const modal = document.getElementById('link-studies-modal');
            const list = document.getElementById('link-studies-candidates-list');
            if (!modal || !list) return;
            list.innerHTML = '';

            const currentArea = document.getElementById('area-select')?.value;
            let candidates = studies.filter(s =>
                s.id !== captureStudyId &&
                getStudyType(s) === 'atomic' &&
                !captureChildStudyRefs.some(r => Number(r.studyId) === s.id)
            );

            if (currentArea) {
                const same = candidates.filter(s => s.area === currentArea);
                const other = candidates.filter(s => s.area !== currentArea);
                candidates = [...same, ...other];
            }

            if (candidates.length === 0) {
                list.innerHTML = '<div class="text-zinc-500 text-sm py-4">No atomic studies available to link.</div>';
            } else {
                candidates.slice(0, 20).forEach(study => {
                    const div = document.createElement('div');
                    div.className = 'bg-zinc-950 border border-zinc-700 hover:border-violet-500 rounded-2xl px-4 py-3 cursor-pointer flex justify-between items-center';
                    const safeName = escapeHtml(study.studyName || 'Untitled');
                    const safeArea = escapeHtml(study.area || '');
                    const safeStation = study.station ? escapeHtml(study.station) : '';
                    const safeDate = escapeHtml(study.date || '');
                    div.innerHTML = `
                        <div>
                            <div class="font-semibold">${safeName}</div>
                            <div class="text-xs text-zinc-400">${safeArea}${safeStation ? ' • ' + safeStation : ''} • ${study.laps?.length || 0} elements • ${safeDate}</div>
                        </div>
                        <div class="text-violet-400"><i class="fa-solid fa-link"></i></div>
                    `;
                    div.onclick = () => {
                        const label = prompt('Process label for this sub-process:', study.studyName || 'Sub-process');
                        if (label === null) return;
                        addChildStudyRef(study.id, label.trim() || study.studyName);
                        closeLinkStudiesModal();
                    };
                    list.appendChild(div);
                });
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeLinkStudiesModal() {
            const modal = document.getElementById('link-studies-modal');
            if (modal) { modal.classList.remove('flex'); modal.classList.add('hidden'); }
        }

        // ==================== 4. HEADER OVERFLOW MENU ====================
        function ensureHeaderMobileMenuLabels() {
            HEADER_MOBILE_MENU_IDS.forEach((id) => {
                const btn = document.getElementById(id);
                const text = HEADER_MOBILE_MENU_LABELS[id];
                if (!btn || !text || btn.querySelector('.header-mobile-menu-label')) return;
                const span = document.createElement('span');
                span.className = 'header-mobile-menu-label text-sm font-medium';
                span.textContent = text;
                btn.appendChild(span);
            });
        }

        function syncHeaderMobileLayout() {
            ensureHeaderMobileMenuLabels();
            const mobile = window.innerWidth < 640;
            const menuItems = document.getElementById('header-mobile-menu-items');
            const actions = document.getElementById('header-actions');
            const anchor = document.getElementById('header-overflow-wrap');
            if (!menuItems || !actions || !anchor) return;

            HEADER_MOBILE_MENU_IDS.forEach((id) => {
                const el = document.getElementById(id);
                if (!el) return;
                if (mobile) {
                    if (el.parentElement !== menuItems) menuItems.appendChild(el);
                    el.classList.add('header-mobile-dropdown-btn');
                } else {
                    if (el.parentElement === menuItems) {
                        actions.insertBefore(el, anchor);
                    }
                    el.classList.remove('header-mobile-dropdown-btn');
                }
            });
        }

        function toggleHeaderOverflowMenu() {
            if (window.innerWidth >= 640) return;
            const menu = document.getElementById('header-secondary');
            if (!menu) return;
            const toggle = document.getElementById('header-overflow-toggle');
            if (menu.classList.contains('header-mobile-open')) {
                closeHeaderOverflowMenu();
                return;
            }
            menu.classList.add('header-mobile-open', 'flex');
            menu.classList.remove('hidden');
            if (toggle) toggle.setAttribute('aria-expanded', 'true');
        }

        function closeHeaderOverflowMenu() {
            const menu = document.getElementById('header-secondary');
            const toggle = document.getElementById('header-overflow-toggle');
            if (!menu) return;
            if (window.innerWidth >= 640) {
                menu.classList.remove('header-mobile-open');
                if (toggle) toggle.setAttribute('aria-expanded', 'false');
                return;
            }
            menu.classList.remove('header-mobile-open', 'flex');
            menu.classList.add('hidden');
            if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }

        function syncHeaderOverflowToggle() {
            const btn = document.getElementById('header-overflow-toggle');
            if (!btn) return;
            const show = !!currentUser && window.innerWidth < 640;
            btn.classList.toggle('hidden', !show);
            btn.classList.toggle('flex', show);
        }

        function bindHeaderMobileMenuClose() {
            HEADER_MOBILE_MENU_IDS.forEach((id) => {
                const btn = document.getElementById(id);
                if (!btn || btn.dataset.mobileMenuCloseBound) return;
                btn.dataset.mobileMenuCloseBound = '1';
                btn.addEventListener('click', () => {
                    if (window.innerWidth < 640) closeHeaderOverflowMenu();
                });
            });
            const densityBtn = document.getElementById('density-btn');
            if (densityBtn && !densityBtn.dataset.mobileMenuCloseBound) {
                densityBtn.dataset.mobileMenuCloseBound = '1';
                densityBtn.addEventListener('click', () => {
                    if (window.innerWidth < 640) closeHeaderOverflowMenu();
                });
            }
        }

        function bindHeaderOverflowMenu() {
            if (document.body.dataset.overflowBound) return;
            document.body.dataset.overflowBound = '1';
            bindHeaderMobileMenuClose();
            const toggle = document.getElementById('header-overflow-toggle');
            if (toggle && !toggle.dataset.overflowToggleBound) {
                toggle.dataset.overflowToggleBound = '1';
                toggle.addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleHeaderOverflowMenu();
                });
            }
            document.addEventListener('click', (e) => {
                const wrap = document.getElementById('header-overflow-wrap');
                if (!wrap || window.innerWidth >= 640) return;
                if (e.target.closest('#header-overflow-toggle')) return;
                if (!wrap.contains(e.target)) closeHeaderOverflowMenu();
            });
            window.addEventListener('resize', () => {
                syncHeaderMobileLayout();
                syncHeaderOverflowToggle();
                if (window.innerWidth >= 640) {
                    const menu = document.getElementById('header-secondary');
                    if (menu) menu.classList.remove('header-mobile-open', 'hidden');
                } else {
                    closeHeaderOverflowMenu();
                }
            });
        }

        // ==================== 5. LOGIN & ROLE HANDLING ====================
        function toggleAssignedCellField() {
            const tmoField = document.getElementById('assigned-cell-field');
            const wtlField = document.getElementById('assigned-wtl-areas-field');
            const role = document.getElementById('login-role')?.value;
            const needsCell = role === 'TMO' || role === 'FACILITATOR';
            if (tmoField) tmoField.style.display = needsCell ? 'block' : 'none';
            if (wtlField) {
                wtlField.style.display = (role === 'WTL') ? 'block' : 'none';
                if (role === 'WTL') populateLoginWTLAreas();
            }
            // Prefill assigned cell from session area when creating
            if (needsCell && sessionContext.areaId) {
                const sel = document.getElementById('login-assigned-cell');
                if (sel && areas.includes(sessionContext.areaId)) sel.value = sessionContext.areaId;
            }
            toggleLoginPinField();
        }

        function populateLoginWTLAreas() {
            const container = document.getElementById('login-wtl-areas');
            if (!container) return;
            container.innerHTML = '';
            areas.forEach(area => {
                const label = document.createElement('label');
                label.className = 'flex items-center gap-2 px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl min-h-[44px] cursor-pointer';
                const checked = sessionContext.areaId === area ? ' checked' : '';
                label.innerHTML = `<input type="checkbox" value="${escapeHtml(area)}" class="rounded border-zinc-600 text-amber-500 focus:ring-amber-500"${checked}> <span class="font-mono text-sm">${escapeHtml(area)}</span>`;
                container.appendChild(label);
            });
        }

        function populateWTLAreaCheckboxes(containerId, prefix) {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.innerHTML = '';
            areas.forEach(area => {
                const label = document.createElement('label');
                label.className = 'flex items-center gap-2 px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs min-h-[44px] cursor-pointer';
                label.innerHTML = `<input type="checkbox" id="${prefix}-${escapeHtml(area)}" value="${escapeHtml(area)}" class="rounded border-zinc-600 text-amber-500 focus:ring-amber-500"> <span class="font-mono">${escapeHtml(area)}</span>`;
                container.appendChild(label);
            });
        }

        function populateAssignedCellSelect() {
            const sel = document.getElementById('login-assigned-cell');
            if (!sel) return;
            sel.innerHTML = '';
            areas.forEach(area => {
                const opt = document.createElement('option');
                opt.value = area;
                opt.textContent = area;
                sel.appendChild(opt);
            });
            if (sessionContext.areaId && areas.includes(sessionContext.areaId)) {
                sel.value = sessionContext.areaId;
            }
        }

        function updateAppVersionBadge() {
            const badge = document.getElementById('app-version-badge');
            if (badge) badge.textContent = `v${APP_VERSION}`;
        }

        function refreshLoginRoleOptions() {
            const sel = document.getElementById('login-role');
            if (!sel) return;
            const current = sel.value;
            const options = [
                { value: 'TMO', label: getRoleLabel('TMO') },
                { value: 'FACILITATOR', label: getRoleLabel('FACILITATOR') },
                { value: 'WTL', label: getRoleLabel('WTL') + ' / Manager' },
                { value: 'CI', label: getRoleLabel('CI') },
                { value: 'ADMIN', label: getRoleLabel('ADMIN') },
                { value: 'OPERATOR', label: getRoleLabel('OPERATOR') + ' (view only)' }
            ];
            sel.innerHTML = options.map(o =>
                `<option value="${o.value}">${escapeHtml(o.label)}</option>`
            ).join('');
            if (options.some(o => o.value === current)) sel.value = current;
            else sel.value = 'TMO';
        }

        function setLoginPortalReason(reasonText, requiredRoleHint) {
            const el = document.getElementById('login-portal-reason');
            if (el) {
                el.textContent = reasonText || 'Sign in to continue.';
                el.classList.remove('hidden');
            }
            const hint = document.getElementById('login-required-role-hint');
            if (hint) {
                if (requiredRoleHint) {
                    hint.textContent = requiredRoleHint;
                    hint.classList.remove('hidden');
                } else {
                    hint.classList.add('hidden');
                }
            }
        }

        function openLoginPortal(action) {
            pendingAuthAction = action || null;
            refreshLoginRoleOptions();
            populateAssignedCellSelect();
            const roleSel = document.getElementById('login-role');
            if (action?.type === 'settings') {
                if (roleSel) roleSel.value = 'ADMIN';
                setLoginPortalReason('Admin sign-in required for Settings / plant configuration.', 'Requires: ' + getRoleLabel('ADMIN'));
            } else if (action?.type === 'home') {
                if (roleSel) roleSel.value = 'TMO';
                setLoginPortalReason('Sign in to open your TimeTrack home. Areas you do not own stay view-only. Plant map is OpsHome.', 'TMO · Facilitator · WTL · CI · Admin · Operator');
            } else if (action?.type === 'create') {
                if (roleSel) roleSel.value = 'TMO';
                const areaNote = sessionContext.areaId ? ` for ${sessionContext.areaId}` : '';
                setLoginPortalReason(`Sign in to create a standard${areaNote}. Mock LAN ID accepted for now.`, 'TMO · Facilitator · WTL · CI · Admin');
            } else if (action?.type === 'open-study' && action.canEdit) {
                setLoginPortalReason('Sign in to edit this study.', null);
            } else {
                setLoginPortalReason('Sign in to continue.', null);
            }
            toggleAssignedCellField();
            switchView('login');
            maybeShowFirstVisitNote();
            const nameInput = document.getElementById('login-name');
            if (nameInput) nameInput.focus();
        }

        function cancelLoginPortal() {
            pendingAuthAction = null;
            if (goOpsHome()) return;
            openLoginPortal({ type: 'home' });
        }

        function bindLoginEnterKey() {
            const loginView = document.getElementById('view-login');
            if (!loginView || loginView.dataset.enterBound) return;
            loginView.dataset.enterBound = '1';
            loginView.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter') return;
                if (loginView.classList.contains('hidden')) return;
                e.preventDefault();
                performLogin();
            });
        }

        function requireAuth(action) {
            const type = action?.type;
            if (currentUser) {
                if (type === 'settings' && !can('openSettings', currentUser)) {
                    showToast(canDenialReason('openSettings', currentUser), 'warn');
                    openLoginPortal({ type: 'settings' });
                    return false;
                }
                if (type === 'create' && !can('createStudy', currentUser)) {
                    showToast(canDenialReason('createStudy', currentUser), 'warn');
                    openLoginPortal(action);
                    return false;
                }
                return true;
            }
            openLoginPortal(action);
            return false;
        }

        function executePendingAuthAction() {
            const action = pendingAuthAction;
            pendingAuthAction = null;
            if (!action || action.type === 'home') {
                goToRoleHome();
                return;
            }
            if (action.type === 'settings') {
                if (!can('openSettings', currentUser)) {
                    showToast(canDenialReason('openSettings', currentUser), 'warn');
                    showPrimaryHome({ pushHistory: false });
                    return;
                }
                goToAdminHome();
                return;
            }
            if (action.type === 'create') {
                if (!can('createStudy', currentUser)) {
                    showToast(canDenialReason('createStudy', currentUser), 'warn');
                    showPrimaryHome({ pushHistory: false });
                    return;
                }
                startNewStudyInSessionArea();
                return;
            }
            if (action.type === 'open-study' && action.studyId) {
                const study = studies.find(s => s.id === action.studyId);
                const wantEdit = !!action.canEdit && can('editStudy', currentUser, study);
                loadStudyIntoCapture(action.studyId, wantEdit);
                return;
            }
            goToRoleHome();
        }

        function performLogin() {
            const name = document.getElementById('login-name')?.value.trim() || 'User';
            const lanId = document.getElementById('login-lan-id')?.value.trim() || '';
            const role = document.getElementById('login-role')?.value;
            if (!role) {
                showToast('Select a role.', 'warn');
                return;
            }
            if (!validateLoginPin(role)) return;
            let assignedCell = null;
            let assignedCells = [];

            if (role === 'TMO' || role === 'FACILITATOR') {
                assignedCell = document.getElementById('login-assigned-cell')?.value || sessionContext.areaId || areas[0];
            }
            if (role === 'WTL') {
                assignedCells = [...document.querySelectorAll('#login-wtl-areas input:checked')].map(cb => cb.value);
                if (assignedCells.length === 0 && sessionContext.areaId) {
                    assignedCells = [sessionContext.areaId];
                }
                if (assignedCells.length === 0) {
                    showToast('Select at least one area for ' + getRoleLabel('WTL') + ' access.', 'warn');
                    return;
                }
            }

            currentUser = { name, role, lanId: lanId || null };
            if (role === 'TMO' || role === 'FACILITATOR') currentUser.assignedCell = assignedCell;
            if (role === 'WTL') currentUser.assignedCells = assignedCells;
            // CI = all areas by default (decision D)
            saveToStorage();
            updateUserInfo();
            applyDensity();
            applyUserAccessToSession();
            if (!pendingAuthAction) pendingAuthAction = { type: 'home' };
            executePendingAuthAction();
            maybeAutoStartGuidedTour();
        }

        function updateSessionContextChip() {
            const chip = document.getElementById('header-context-chip');
            const text = document.getElementById('header-context-text');
            if (!chip || !text) return;
            if (sessionContext.areaId) {
                const dept = findDepartmentForArea(sessionContext.areaId) || getDepartmentById(sessionContext.departmentId);
                const deptName = dept?.name || (sessionContext.fromOpsHub ? 'OpsHub' : '');
                text.textContent = deptName
                    ? `${deptName} · ${sessionContext.areaId}`
                    : sessionContext.areaId;
                chip.classList.remove('hidden');
                chip.classList.add('inline-flex');
            } else {
                chip.classList.add('hidden');
                chip.classList.remove('inline-flex');
            }
            try { updateOpsHubHomeCta(); } catch (e) { /* ignore */ }
        }

        function updateUserInfo() {
            const badge = document.getElementById('user-info');
            const text = document.getElementById('user-info-text');
            const densityBtn = document.getElementById('density-btn');
            const settingsBtn = document.getElementById('header-settings-btn');

            // Guest chrome: glossary/share always available on shop floor; settings always visible (gates Admin)
            const shareBtn = document.getElementById('header-share-btn');
            const glossaryBtn = document.getElementById('header-glossary-btn');
            if (shareBtn) { shareBtn.classList.remove('hidden'); shareBtn.classList.add('flex'); }
            if (glossaryBtn) { glossaryBtn.classList.remove('hidden'); glossaryBtn.classList.add('flex'); }
            if (settingsBtn) { settingsBtn.classList.remove('hidden'); settingsBtn.classList.add('flex'); }

            if (!currentUser) {
                if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
                const logoutBtn = document.getElementById('logout-btn');
                const notifBtn = document.getElementById('notifications-btn');
                const helpBtn = document.getElementById('header-help-btn');
                if (logoutBtn) logoutBtn.classList.add('hidden');
                if (notifBtn) notifBtn.classList.add('hidden');
                if (helpBtn) helpBtn.classList.add('hidden');
                if (densityBtn) densityBtn.classList.add('hidden');
                syncHeaderMobileLayout();
                syncHeaderOverflowToggle();
                updateSessionContextChip();
                return;
            }

            if (!badge || !text) return;

            badge.classList.remove('hidden');
            badge.classList.add('flex');

            const roleLabel = getRoleLabel(currentUser.role);
            let display = `${currentUser.name} · ${roleLabel}`;
            if (currentUser.lanId) display += ` · ${currentUser.lanId}`;
            if (currentUser.assignedCell) display += ` (${currentUser.assignedCell})`;
            if (currentUser.role === 'WTL' && currentUser.assignedCells?.length) {
                display += ` (${currentUser.assignedCells.join(', ')})`;
            }
            text.textContent = display;

            if (densityBtn) densityBtn.classList.toggle('hidden', currentUser.role === 'OPERATOR');
            const logoutBtn = document.getElementById('logout-btn');
            const notifBtn = document.getElementById('notifications-btn');
            const helpBtn = document.getElementById('header-help-btn');
            if (logoutBtn) { logoutBtn.classList.remove('hidden'); logoutBtn.classList.add('flex'); }
            if (notifBtn) { notifBtn.classList.remove('hidden'); notifBtn.classList.add('flex'); }
            if (helpBtn) {
                const showHelp = currentUser.role === 'TMO' || currentUser.role === 'FACILITATOR' || currentUser.role === 'ADMIN';
                helpBtn.classList.toggle('hidden', !showHelp);
                helpBtn.classList.toggle('flex', showHelp);
            }
            syncHeaderMobileLayout();
            syncHeaderOverflowToggle();
            syncNotificationBadge();
            updateSessionContextChip();
        }

        function logout() {
            clearNavStack();
            currentUser = null;
            pendingAuthAction = null;
            captureSessionReadOnly = false;
            localStorage.removeItem('timetrack_last_user_v20');

            const userInfo = document.getElementById('user-info');
            if (userInfo) { userInfo.classList.add('hidden'); userInfo.classList.remove('flex'); }

            const densityBtn = document.getElementById('density-btn');
            if (densityBtn) densityBtn.classList.add('hidden');

            const logoutBtn = document.getElementById('logout-btn');
            const notifBtn = document.getElementById('notifications-btn');
            const overflowToggle = document.getElementById('header-overflow-toggle');
            if (logoutBtn) logoutBtn.classList.add('hidden');
            if (notifBtn) notifBtn.classList.add('hidden');
            if (overflowToggle) overflowToggle.classList.add('hidden');
            closeShareAppModal();
            closeGlossaryModal();
            closeHeaderOverflowMenu();
            if (window.innerWidth < 640) {
                const actions = document.getElementById('header-actions');
                const anchor = document.getElementById('header-overflow-wrap');
                HEADER_MOBILE_MENU_IDS.forEach((id) => {
                    const el = document.getElementById(id);
                    if (el && actions && anchor && el.parentElement !== actions) {
                        actions.insertBefore(el, anchor);
                    }
                });
            }

            updateUserInfo();
            showPrimaryHome({ pushHistory: false });
        }

        function getCurrentView() {
            const views = ['shop-map', 'area-hub', 'login', 'admin-home', 'tmo-home', 'wtl-home', 'operator-home', 'capture', 'studies', 'notifications'];
            for (const v of views) {
                const el = document.getElementById('view-' + v);
                if (el && !el.classList.contains('hidden')) return v;
            }
            return null;
        }

        function clearNavStack() {
            navStack = [];
            updateHeaderBackButton(null);
        }

        function updateHeaderBackButton(view) {
            const btn = document.getElementById('header-back-btn');
            const label = document.getElementById('header-back-label');
            if (!btn) return;
            const activeView = view || getCurrentView();
            const show = activeView !== null;
            btn.hidden = !show;
            btn.classList.remove('hidden');
            btn.classList.toggle('flex', show);
            btn.style.display = show ? 'flex' : 'none';
            btn.setAttribute('aria-label', 'Back to timer');
            btn.title = 'Back to timer';
            if (label) label.textContent = 'Timer';
        }

        // ---------- Phase 1: Shop map + area hub (directory is OpsHome only) ----------
        function showShopMap() {
            goOpsHome();
        }

        function renderShopMap() {
            /* Plant directory is OpsHome only — do not paint a TimeTrack shop map. */
        }

        function selectDepartmentFromMap() {
            goOpsHome();
        }

        function showDepartmentPick() {
            goOpsHome();
        }

        function selectAreaFromMap(deptId, areaId) {
            if (goOpsHome()) return;
            sessionContext.departmentId = deptId || findDepartmentForArea(areaId)?.id || null;
            sessionContext.areaId = ensureAreaRegistered(areaId) || areaId;
            saveSessionContext();
            showAreaTimerHome({ forceFresh: true });
        }

        function showAreaHub() {
            goOpsHome();
        }

        function renderAreaHub() {
            goOpsHome();
        }

        function requestCreateStandard() {
            if (!requireAuth({ type: 'create' })) return;
            startNewStudyInSessionArea();
        }

        function requestOpenSettings() {
            if (!requireAuth({ type: 'settings' })) return;
            goToAdminHome();
        }

        function openAreaStudies() {
            const filter = document.getElementById('studies-area-filter');
            if (filter && sessionContext.areaId) {
                // ensure options exist then set
                populateStudiesAreaFilter();
                filter.value = sessionContext.areaId;
            }
            switchView('studies');
        }

        function startNewStudyInSessionArea() {
            applyUserAccessToSession();
            const permitted = getPermittedAreas();
            if (!sessionContext.areaId && permitted.length) {
                sessionContext.areaId = permitted[0];
                saveSessionContext();
            }
            if (sessionContext.areaId) {
                showAreaTimerHome({ forceFresh: true });
                captureOpenStudyDetailsOnShow = !guidedTourActive;
                if (captureOpenStudyDetailsOnShow) {
                    try { openStudyDetailsPanel(); } catch (e) { /* optional */ }
                }
                return;
            }
            resetCaptureState();
            captureSessionReadOnly = false;
            captureOpenStudyDetailsOnShow = !guidedTourActive;
            switchView('capture');
            setWorkflowMode('elements');
            populateCaptureAreas();
            const sel = document.getElementById('area-select');
            if (sel && permitted.length) sel.value = permitted[0];
            renderLaps();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
            updateCaptureContextChip();
            syncCaptureMetaReadOnly();
            if (captureOpenStudyDetailsOnShow) {
                try { openStudyDetailsPanel(); } catch (e) { /* optional */ }
            }
        }

        function goToAdminHome() {
            if (!can('openSettings', currentUser)) {
                openLoginPortal({ type: 'settings' });
                return;
            }
            clearNavStack();
            document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
            document.getElementById('view-admin-home')?.classList.remove('hidden');
            updateHeaderBackButton('admin-home');
            applyDensity();
            syncNotificationBadge();
            renderHomeAccessAreas();
        }

        function getOpenOverlayId() {
            const overlays = [
                'study-details-panel', 'takt-wact-modal', 'elemental-modal',
                'std-doc-modal', 'manage-modal', 'admin-help-modal', 'admin-settings-modal', 'backup-import-modal', 'share-app-modal', 'copy-template-modal',
                'link-studies-modal', 'line-report-modal', 'metric-info-modal', 'glossary-modal', 'delete-reason-modal',
                'reject-reason-modal', 'audit-log-modal', 'study-history-modal'
            ];
            for (const id of overlays) {
                const el = document.getElementById(id);
                if (el && !el.classList.contains('hidden')) return id;
            }
            return null;
        }

        function closeOpenOverlay() {
            const id = getOpenOverlayId();
            if (!id) return false;
            const closers = {
                'study-details-panel': closeStudyDetailsPanel,
                'takt-wact-modal': closeTaktWactModal,
                'elemental-modal': closeElementalModal,
                'std-doc-modal': closeStandardizationDocument,
                'manage-modal': closeManageModal,
                'admin-help-modal': closeAdminHelpModal,
                'admin-settings-modal': closeAdminSettingsModal,
                'backup-import-modal': closeBackupImportModal,
                'share-app-modal': closeShareAppModal,
                'copy-template-modal': closeCopyTemplateModal,
                'link-studies-modal': closeLinkStudiesModal,
                'line-report-modal': closeLineReportModal,
                'metric-info-modal': closeMetricInfo,
                'glossary-modal': closeGlossaryModal,
                'delete-reason-modal': closeDeleteReasonModal,
                'reject-reason-modal': closeRejectReasonModal,
                'audit-log-modal': closeAuditLogModal,
                'study-history-modal': closeStudyHistoryModal
            };
            const closeFn = closers[id];
            if (closeFn) closeFn();
            return true;
        }

        function navigateBack() {
            if (closeOpenOverlay()) return;
            showPrimaryHome({ pushHistory: false });
        }

        function isSwipeBackEligible() {
            const view = getCurrentView();
            return view === 'capture' || view === 'studies' || view === 'area-hub';
        }

        function bindSwipeBackNavigation() {
            if (document.body.dataset.swipeBackBound) return;
            document.body.dataset.swipeBackBound = '1';
            document.addEventListener('touchstart', (e) => {
                if (!isSwipeBackEligible()) return;
                const t = e.touches[0];
                if (!t || t.clientX > 28) return;
                swipeBackTouch = { startX: t.clientX, startY: t.clientY, tracking: true };
            }, { passive: true });
            document.addEventListener('touchmove', (e) => {
                if (!swipeBackTouch.tracking) return;
                const t = e.touches[0];
                if (!t) return;
                const dx = t.clientX - swipeBackTouch.startX;
                const dy = Math.abs(t.clientY - swipeBackTouch.startY);
                if (dx > 72 && dx > dy * 1.4) {
                    swipeBackTouch.tracking = false;
                    navigateBack();
                }
            }, { passive: true });
            document.addEventListener('touchend', () => { swipeBackTouch.tracking = false; }, { passive: true });
        }

        function accessHomeViewForRole(role) {
            if (role === 'ADMIN') return 'admin-home';
            if (role === 'TMO' || role === 'FACILITATOR') return 'tmo-home';
            if (role === 'WTL' || role === 'CI') return 'wtl-home';
            return 'operator-home';
        }

        function canWriteHomeArea(areaId) {
            if (!currentUser || !areaId) return false;
            if (!can('createStudy', currentUser)) return false;
            if (currentUser.role === 'ADMIN' || currentUser.role === 'CI') return true;
            return userHasAreaAccess(currentUser, areaId);
        }

        function studyStatusCountsForArea(areaId) {
            const list = studies.filter((s) => studyMatchesArea(s, areaId));
            return {
                total: list.length,
                approved: list.filter((s) => getStudyStatus(s) === 'approved').length,
                submitted: list.filter((s) => getStudyStatus(s) === 'submitted').length,
                draft: list.filter((s) => getStudyStatus(s) === 'draft').length
            };
        }

        function openHomeAreaStudies(areaId) {
            const area = resolveAreaInList(areaId) || areaId;
            sessionContext.areaId = area;
            const dept = findDepartmentForArea(area);
            if (dept) sessionContext.departmentId = dept.id;
            saveSessionContext();
            openAreaStudies();
        }

        function startStudyForHomeArea(areaId) {
            const area = resolveAreaInList(areaId) || areaId;
            if (!canWriteHomeArea(area)) {
                showToast('View only in this area — open studies to read standards.', 'warn');
                openHomeAreaStudies(area);
                return;
            }
            sessionContext.areaId = area;
            const dept = findDepartmentForArea(area);
            if (dept) sessionContext.departmentId = dept.id;
            saveSessionContext();
            startNewStudyInSessionArea();
        }

        function openHomeAreaOnOpsHome(areaId) {
            const area = resolveAreaInList(areaId) || areaId;
            sessionContext.areaId = area;
            const dept = findDepartmentForArea(area);
            if (dept) sessionContext.departmentId = dept.id;
            saveSessionContext();
            goOpsHome();
        }

        function renderHomeAccessAreas() {
            const ids = [
                'home-access-areas-admin',
                'home-access-areas-tmo',
                'home-access-areas-wtl',
                'home-access-areas-operator'
            ];
            const list = areas.slice();
            const writeFirst = list.filter((a) => canWriteHomeArea(a));
            const viewRest = list.filter((a) => !canWriteHomeArea(a));
            const ordered = writeFirst.concat(viewRest);
            const html = ordered.length
                ? `<div class="text-[10px] text-zinc-500 tracking-widest uppercase mb-3">Areas on this plant</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${ordered.map((area) => {
                    const write = canWriteHomeArea(area);
                    const c = studyStatusCountsForArea(area);
                    const safe = escapeHtml(area);
                    return `<div class="bg-zinc-900 border ${write ? 'border-amber-500/40' : 'border-zinc-700'} rounded-3xl p-4">
                        <div class="flex flex-wrap items-start justify-between gap-2 mb-2">
                            <div>
                                <div class="font-mono text-lg font-semibold">${safe}</div>
                                <div class="text-xs text-zinc-500 mt-0.5">${write ? 'Your access — capture' : 'View only'}</div>
                            </div>
                            <span class="text-[10px] px-2 py-1 rounded-full ${write ? 'bg-amber-500/20 text-amber-300' : 'bg-zinc-800 text-zinc-400'}">${write ? 'WRITE' : 'VIEW'}</span>
                        </div>
                        <p class="text-xs text-zinc-400 mb-3">${c.total} studies · ${c.approved} approved · ${c.submitted} submitted · ${c.draft} draft</p>
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="openHomeAreaStudies('${safe}')" class="min-h-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-sm">Studies</button>
                            ${write
                                ? `<button type="button" onclick="startStudyForHomeArea('${safe}')" class="min-h-[44px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm">New study</button>`
                                : `<button type="button" onclick="openHomeAreaStudies('${safe}')" class="min-h-[44px] px-3 rounded-xl bg-zinc-800 border border-zinc-600 text-sm text-zinc-300">View standards</button>`}
                            <button type="button" onclick="openHomeAreaOnOpsHome('${safe}')" class="min-h-[44px] px-3 rounded-xl border border-amber-500/50 text-amber-300 text-sm">OpsHome map</button>
                        </div>
                    </div>`;
                }).join('')}</div>`
                : `<p class="text-sm text-zinc-500">No areas on this device yet.</p>`;
            ids.forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = html;
            });

            const tmoName = document.getElementById('tmo-name');
            const tmoCell = document.getElementById('tmo-cell');
            if (tmoName) tmoName.textContent = currentUser?.name || '—';
            if (tmoCell) tmoCell.textContent = currentUser?.assignedCell || '—';
            const wtlAreas = document.getElementById('wtl-areas');
            if (wtlAreas) {
                const scoped = getUserAreas(currentUser);
                wtlAreas.textContent = scoped.length ? scoped.join(', ') : 'All areas';
            }
            const pendingEl = document.getElementById('wtl-pending-count');
            if (pendingEl) {
                const pending = studies.filter((s) => getStudyStatus(s) === 'submitted' && userHasAreaAccess(currentUser, studyAreaOf(s))).length;
                pendingEl.textContent = pending ? `${pending} submitted ${pending === 1 ? 'study' : 'studies'} awaiting review` : '';
            }
        }

        function goToRoleHome() {
            clearNavStack();
            if (!currentUser) {
                openLoginPortal({ type: 'home' });
                return;
            }
            if (currentUser.role === 'TMO' || currentUser.role === 'FACILITATOR') {
                maybeCreateDraftReminders();
            }
            if (currentUser.role === 'WTL' || currentUser.role === 'CI') {
                maybeCreateWtlStaleSubmittedAlerts();
                maybeCreateWtlApprovalNudges();
            }
            applyUserAccessToSession();
            applyDensity();
            syncNotificationBadge();
            renderHomeAccessAreas();
            switchView(accessHomeViewForRole(currentUser.role), { pushHistory: false });
            refreshGuidedTourIfActive();
        }

        // ==================== 6. DENSITY MODE ====================
        function applyDensity() {
            const body = document.body;
            const btn = document.getElementById('density-btn');
            const label = document.getElementById('density-label');
            if (!body || !btn || !label) return;

            if (densityMode === 'compact') {
                body.classList.add('density-compact');
                btn.classList.add('bg-emerald-900', 'text-emerald-300');
                label.textContent = 'Comfort';
            } else {
                body.classList.remove('density-compact');
                btn.classList.remove('bg-emerald-900', 'text-emerald-300');
                label.textContent = 'Compact';
            }
        }

        function toggleDensityMode() {
            densityMode = (densityMode === 'compact') ? 'comfortable' : 'compact';
            applyDensity();
            saveToStorage();
        }

        // ==================== 7. CAPTURE VIEW HELPERS ====================
        function onAreaChange() {
            const sel = document.getElementById('area-select');
            if (sel?.value) {
                sessionContext.areaId = sel.value;
                saveSessionContext();
            }
            syncStationSuggestions();
            renderLaps();
            renderWorkInstructions();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
            updateOEEPerformanceCard();
            updateCaptureContextChip();
        }

        function onStationChange() {
            updateCaptureContextChip();
            // Allow station typing from OpsHub even if other capture gates are strict
            if (isReadOnlyMode() && !isOpsHubCellContext()) return;
            persistCaptureStudyFields();
        }

        function getCaptureMetaFields() {
            return {
                observedOperator: document.getElementById('study-observed-operator')?.value?.trim() || '',
                partNumber: document.getElementById('study-part-number')?.value?.trim() || '',
                goals: getStudyGoalsFromUI()
            };
        }

        function onCaptureMetaChange() {
            if (isReadOnlyMode()) return;
            persistCaptureStudyFields();
            updateCaptureContextChip();
        }

        function onStudyGoalsChange() {
            if (isReadOnlyMode()) return;
            persistCaptureStudyFields();
            updateStats();
            renderLaps();
        }

        function applyTaktFieldsFromStudy(study) {
            if (!study) return;
            const m = study.metrics || {};
            const demandEl = document.getElementById('takt-demand');
            const shiftEl = document.getElementById('takt-shift-hours');
            const breaksEl = document.getElementById('takt-breaks-min');
            const legacyDemand = parseFloat(study.targetOutput);
            const demand = m.taktDemand > 0 ? m.taktDemand : (legacyDemand > 0 ? legacyDemand : null);
            if (demandEl && demand > 0) demandEl.value = demand;
            if (shiftEl && m.taktShiftHours > 0) shiftEl.value = m.taktShiftHours;
            if (breaksEl && m.taktBreaksMin != null && m.taktBreaksMin >= 0) breaksEl.value = m.taktBreaksMin;
        }

        function onStudyNameChange() {
            updateCaptureContextChip();
            if (!isReadOnlyMode()) persistCaptureStudyFields();
        }

        function updateCaptureContextChip() {
            const textEl = document.getElementById('capture-context-text');
            if (!textEl) return;
            const area = document.getElementById('area-select')?.value?.trim() || '';
            const station = document.getElementById('station-input')?.value?.trim() || '';
            const job = document.getElementById('study-name')?.value?.trim() || '';
            const areaLabel = area || 'No area';
            const stationLabel = station || 'No station';
            const jobLabel = job || 'Untitled study';
            textEl.textContent = `${areaLabel} · ${stationLabel} · ${jobLabel}`;
        }

        function openStudyDetailsPanel() {
            const panel = document.getElementById('study-details-panel');
            if (!panel) return;
            panel.classList.remove('hidden');
            panel.classList.add('flex');
            syncScadaMappingSectionVisibility();
            if (captureStudyId) {
                const study = studies.find(s => s.id === captureStudyId);
                syncScadaMappingUI(study);
            }
            syncCaptureMetaReadOnly();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
        }

        function closeStudyDetailsPanel() {
            const panel = document.getElementById('study-details-panel');
            if (!panel) return;
            panel.classList.remove('flex');
            panel.classList.add('hidden');
            updateCaptureContextChip();
        }

        function syncCaptureStatLabel() {
            const label = document.getElementById('capture-stat-lap-label');
            if (!label) return;
            label.textContent = workflowMode === 'cycles' ? 'Cycles' : 'Elements';
        }

        function scrollToCaptureSection(sectionId) {
            closeCaptureOverflowMenu();
            const el = document.getElementById(sectionId);
            if (!el) return;
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function openCaptureTaktTools() {
            openTaktWactModal();
        }

        function getLiveTaktSeconds() {
            const demand = parseFloat(document.getElementById('takt-demand')?.value) || 0;
            const shiftHrs = parseFloat(document.getElementById('takt-shift-hours')?.value) || 0;
            const breaksMin = parseFloat(document.getElementById('takt-breaks-min')?.value) || 0;
            const computed = computeTaktSeconds(demand, shiftHrs, breaksMin);
            if (computed) return computed;
            return parseFloat(document.getElementById('takt-time-display')?.textContent?.replace(/,/g, '')) || 0;
        }

        /** Active Line Tools tab: 'takt' | 'or' */
        let lineToolsTab = 'takt';
        /** User hand-edited OR expected — don't auto-overwrite until fill buttons */
        let orExpectedManual = false;

        function openTaktWactModal(tab) {
            const modal = document.getElementById('takt-wact-modal');
            if (!modal) return;
            closeCaptureOverflowMenu();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            calculateTAKT();
            const initial = (tab === 'or' || tab === 'staffing') ? 'or' : 'takt';
            if (initial === 'or') orExpectedManual = false;
            setLineToolsTab(initial);
        }

        function closeTaktWactModal() {
            const modal = document.getElementById('takt-wact-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function openTACTModal() { openTaktWactModal('takt'); }

        function closeTACTModal() { closeTaktWactModal(); }

        /** Legacy entry — opens same Line Tools modal on Staffing OR% tab */
        function openORRateModal() {
            openTaktWactModal('or');
        }

        function closeORRateModal() {
            closeTaktWactModal();
        }

        function setLineToolsTab(tab) {
            lineToolsTab = tab === 'or' ? 'or' : 'takt';
            const taktPanel = document.getElementById('line-tools-panel-takt');
            const orPanel = document.getElementById('line-tools-panel-or');
            const taktTab = document.getElementById('line-tools-tab-takt');
            const orTab = document.getElementById('line-tools-tab-or');
            const sub = document.getElementById('line-tools-header-sub');

            if (taktPanel) taktPanel.classList.toggle('hidden', lineToolsTab !== 'takt');
            if (orPanel) orPanel.classList.toggle('hidden', lineToolsTab !== 'or');

            const styleTab = (btn, active, activeBg) => {
                if (!btn) return;
                btn.setAttribute('aria-selected', active ? 'true' : 'false');
                btn.classList.toggle('bg-emerald-600', active && activeBg === 'emerald');
                btn.classList.toggle('text-white', active && activeBg === 'emerald');
                btn.classList.toggle('bg-amber-500', active && activeBg === 'amber');
                btn.classList.toggle('text-zinc-950', active && activeBg === 'amber');
                btn.classList.toggle('bg-zinc-800', !active);
                btn.classList.toggle('text-zinc-300', !active);
                btn.classList.toggle('hover:bg-zinc-700', !active);
            };
            styleTab(taktTab, lineToolsTab === 'takt', 'emerald');
            styleTab(orTab, lineToolsTab === 'or', 'amber');

            if (sub) {
                sub.textContent = lineToolsTab === 'or'
                    ? 'Compare actual production to an editable expected / target output.'
                    : 'Station capability — then Staffing OR% for operating rate.';
            }

            calculateTAKT();
            if (lineToolsTab === 'or') {
                syncORPeriodFromTakt();
                updateORStudyChip();
                if (!orExpectedManual) fillORExpectedFromDemand({ silent: true });
                calculateORRate();
            }
        }

        function onTaktLineInputsChange() {
            calculateTAKT();
            if (!orExpectedManual) {
                /* keep OR expected aligned with demand when user hasn't hand-edited */
                const expectedEl = document.getElementById('or-expected-output');
                const demand = parseFloat(document.getElementById('takt-demand')?.value) || 0;
                if (expectedEl && demand > 0 && lineToolsTab === 'or') {
                    expectedEl.value = String(Math.round(demand));
                }
            }
            syncORPeriodFromTakt();
            if (lineToolsTab === 'or') {
                updateORStudyChip();
                calculateORRate();
            }
        }

        function getLineToolsSnapshot() {
            const demand = parseFloat(document.getElementById('takt-demand')?.value) || 0;
            const shiftHrs = parseFloat(document.getElementById('takt-shift-hours')?.value) || 0;
            const breaksMin = parseFloat(document.getElementById('takt-breaks-min')?.value) || 0;
            const availableHrs = shiftHrs > 0
                ? Math.max(0, shiftHrs - (breaksMin > 0 ? breaksMin / 60 : 0))
                : 0;
            const wactMs = typeof getCurrentWACT === 'function' ? getCurrentWACT() : 0;
            const wactSec = wactMs > 0 ? Math.round(wactMs / 1000) : 0;
            const unitsPerOpPerHour = wactSec > 0 ? (3600 / wactSec) : 0;
            const name = document.getElementById('study-name')?.value?.trim() || '';
            const area = document.getElementById('area-select')?.value?.trim() || '';
            const station = document.getElementById('station-input')?.value?.trim() || '';
            return { demand, shiftHrs, breaksMin, availableHrs, wactMs, wactSec, unitsPerOpPerHour, name, area, station };
        }

        function syncORPeriodFromTakt() {
            const periodEl = document.getElementById('or-period-hours');
            if (!periodEl) return;
            const snap = getLineToolsSnapshot();
            if (snap.availableHrs > 0) {
                periodEl.value = String(Math.round(snap.availableHrs * 100) / 100);
            } else if (snap.shiftHrs > 0) {
                periodEl.value = String(snap.shiftHrs);
            }
        }

        function updateORStudyChip() {
            const chip = document.getElementById('or-line-study-chip');
            if (!chip) return;
            const snap = getLineToolsSnapshot();
            const title = [snap.area, snap.station, snap.name || 'Current capture'].filter(Boolean).join(' · ');
            const bits = [];
            if (snap.demand > 0) bits.push(`Demand <strong class="text-zinc-200 font-mono">${snap.demand.toLocaleString()}</strong> u/shift`);
            if (snap.wactSec > 0) bits.push(`WACT <strong class="text-zinc-200 font-mono">${snap.wactSec}s</strong> (~${snap.unitsPerOpPerHour.toFixed(1)} u/hr/op)`);
            if (snap.availableHrs > 0) bits.push(`Avail <strong class="text-zinc-200 font-mono">${snap.availableHrs.toFixed(2)}</strong> hr`);
            chip.innerHTML = `<div class="text-zinc-200 font-medium text-sm mb-1">${escapeHtml(title)}</div>${bits.length ? bits.join(' · ') : 'Set demand / shift on the TAKT &amp; WACT tab, or type expected output below.'}`;
        }

        function onORExpectedManualEdit() {
            orExpectedManual = true;
        }

        function onORStaffingInputsChange() {
            /* operators/period affect capacity fill only when user re-fills; no auto overwrite if manual */
            updateORStudyChip();
        }

        function fillORExpectedFromDemand(opts = {}) {
            const expectedEl = document.getElementById('or-expected-output');
            const snap = getLineToolsSnapshot();
            if (!expectedEl) return;
            if (snap.demand > 0) {
                expectedEl.value = String(Math.round(snap.demand));
                if (!opts.silent) orExpectedManual = false;
            } else if (!opts.silent) {
                showToast('Set customer demand on the TAKT & WACT tab first', 'warn');
            }
            updateORStudyChip();
            calculateORRate();
        }

        function fillORExpectedFromCapacity() {
            const expectedEl = document.getElementById('or-expected-output');
            const ops = parseFloat(document.getElementById('or-actual-operators')?.value) || 1;
            const period = parseFloat(document.getElementById('or-period-hours')?.value) || 0;
            const snap = getLineToolsSnapshot();
            if (!expectedEl) return;
            if (!(snap.unitsPerOpPerHour > 0) || !(period > 0)) {
                showToast('Need WACT from the study and a period length', 'warn');
                return;
            }
            const expected = Math.round(snap.unitsPerOpPerHour * Math.max(1, ops) * period);
            expectedEl.value = String(expected);
            orExpectedManual = false;
            updateORStudyChip();
            calculateORRate();
        }

        function fillORExpectedFromRate() {
            const expectedEl = document.getElementById('or-expected-output');
            const targetRate = parseFloat(document.getElementById('or-target-rate')?.value) || 0;
            const unit = document.getElementById('or-rate-unit')?.value === 'shift' ? 'shift' : 'hour';
            const periodHrs = parseFloat(document.getElementById('or-period-hours')?.value) || 0;
            const operators = parseFloat(document.getElementById('or-actual-operators')?.value) || 0;
            if (!expectedEl) return;
            if (targetRate <= 0 || operators <= 0) {
                showToast('Enter target rate and operators', 'warn');
                return;
            }
            let expected;
            if (unit === 'hour') {
                if (periodHrs <= 0) {
                    showToast('Enter period hours for hourly rate', 'warn');
                    return;
                }
                expected = targetRate * operators * periodHrs;
            } else {
                expected = targetRate * operators;
            }
            expectedEl.value = String(Math.round(expected));
            orExpectedManual = true;
            calculateORRate();
        }

        function openCapturePeriodicSection() {
            closeCaptureOverflowMenu();
            togglePeriodicWorkSection(true);
            scrollToCaptureSection('periodic-work-section');
        }

        function openCaptureWorkInstructions() {
            closeCaptureOverflowMenu();
            toggleWorkInstructionsSection(true);
            scrollToCaptureSection('work-instructions-section');
        }

        function toggleCaptureOverflowMenu() {
            const menu = document.getElementById('capture-overflow-menu');
            if (!menu) return;
            const opening = menu.classList.contains('hidden');
            closeCaptureOverflowMenu();
            if (opening) menu.classList.remove('hidden');
        }

        function closeCaptureOverflowMenu() {
            const menu = document.getElementById('capture-overflow-menu');
            if (menu) menu.classList.add('hidden');
        }

        function bindCaptureOverflowMenu() {
            if (document.body.dataset.captureOverflowBound) return;
            document.body.dataset.captureOverflowBound = '1';
            document.addEventListener('click', (e) => {
                const wrap = document.getElementById('capture-overflow-wrap');
                if (!wrap || wrap.contains(e.target)) return;
                closeCaptureOverflowMenu();
            });
        }

        function toggleCaptureFinalizeOverflowMenu() {
            const menu = document.getElementById('capture-finalize-overflow-menu');
            if (!menu) return;
            const opening = menu.classList.contains('hidden');
            closeCaptureFinalizeOverflowMenu();
            closeCaptureOverflowMenu();
            if (opening) menu.classList.remove('hidden');
        }

        function closeCaptureFinalizeOverflowMenu() {
            const menu = document.getElementById('capture-finalize-overflow-menu');
            if (menu) menu.classList.add('hidden');
        }

        function bindCaptureFinalizeOverflowMenu() {
            if (document.body.dataset.captureFinalizeOverflowBound) return;
            document.body.dataset.captureFinalizeOverflowBound = '1';
            document.addEventListener('click', (e) => {
                const wrap = document.getElementById('capture-finalize-overflow-wrap');
                if (!wrap || wrap.contains(e.target)) return;
                closeCaptureFinalizeOverflowMenu();
            });
        }

        function updateCapturePeriodicBadge() {
            const badge = document.getElementById('capture-periodic-badge');
            if (!badge) return;
            const flagged = laps.filter(l => !isRegularElement(l)).length;
            const count = periodicWorkItems.length + flagged;
            badge.textContent = count > 9 ? '9+' : String(count);
            badge.classList.toggle('hidden', count === 0);
        }

        function updateCaptureWorkInstructionsBadge() {
            const badge = document.getElementById('capture-wi-badge');
            if (!badge) return;
            const count = workInstructions.length;
            badge.textContent = count > 9 ? '9+' : String(count);
            badge.classList.toggle('hidden', count === 0);
        }

        function syncPeriodicWorkCollapseIcon(collapsed) {
            const iconWrap = document.getElementById('periodic-work-collapse-icon');
            if (!iconWrap) return;
            const icon = iconWrap.querySelector('i');
            if (!icon) return;
            icon.classList.toggle('fa-chevron-down', !collapsed);
            icon.classList.toggle('fa-chevron-up', collapsed);
        }

        function syncPeriodicSectionVisibility() {
            const section = document.getElementById('periodic-work-section');
            const body = document.getElementById('periodic-work-body');
            if (!section || !body) return;
            const readOnly = isReadOnlyMode();
            const hasFlaggedElements = laps.some(l => !isRegularElement(l));
            const hasItems = periodicWorkItems.length > 0 || hasFlaggedElements;
            if (readOnly && !hasItems) {
                section.classList.add('hidden');
                return;
            }
            const bodyCollapsed = body.classList.contains('hidden');
            section.classList.toggle('hidden', bodyCollapsed && !hasItems);
        }

        function initPeriodicWorkCollapse() {
            const body = document.getElementById('periodic-work-body');
            if (!body) return;
            let stored = localStorage.getItem(PERIODIC_WORK_COLLAPSED_KEY);
            if (stored === null) stored = '1';
            const collapsed = stored === '1';
            body.classList.toggle('hidden', collapsed);
            syncPeriodicWorkCollapseIcon(collapsed);
            syncPeriodicSectionVisibility();
        }

        function togglePeriodicWorkSection(forceExpand) {
            const body = document.getElementById('periodic-work-body');
            if (!body) return;
            if (forceExpand === true) body.classList.remove('hidden');
            else if (forceExpand === false) body.classList.add('hidden');
            else body.classList.toggle('hidden');
            const collapsed = body.classList.contains('hidden');
            localStorage.setItem(PERIODIC_WORK_COLLAPSED_KEY, collapsed ? '1' : '0');
            syncPeriodicWorkCollapseIcon(collapsed);
            syncPeriodicSectionVisibility();
        }

        function syncWorkInstructionsSectionVisibility() {
            const section = document.getElementById('work-instructions-section');
            const body = document.getElementById('work-instructions-body');
            if (!section || !body) return;
            const bodyCollapsed = body.classList.contains('hidden');
            const hasSteps = workInstructions.length > 0;
            section.classList.toggle('hidden', bodyCollapsed && !hasSteps);
        }

        function syncCaptureMetaReadOnly() {
            const readOnly = isReadOnlyMode();
            // Station is always editable in OpsHub cell context (setup before timing)
            const stationReadOnly = readOnly && !isOpsHubCellContext();
            ['station-input', 'study-observed-operator', 'study-part-number', 'study-goal-study-sec', 'study-goal-process-sec',
                'study-name', 'study-date', 'study-shift', 'study-shift-custom', 'allowance-input',
                'scada-line-tag', 'scada-station-tag', 'scada-cycle-complete-tag', 'scada-part-count-tag'].forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                const lock = id === 'station-input' ? stationReadOnly : readOnly;
                el.disabled = lock;
                el.classList.toggle('opacity-60', lock);
                el.classList.toggle('cursor-not-allowed', lock);
            });
            const areaSel = document.getElementById('area-select');
            if (areaSel) {
                const permitted = getPermittedAreas();
                const lockArea = readOnly || isOpsHubCellContext()
                    || (currentUser && permitted.length === 1);
                areaSel.disabled = lockArea;
                areaSel.classList.toggle('opacity-60', lockArea);
                areaSel.classList.toggle('cursor-not-allowed', lockArea);
            }
            syncStationSuggestions();
            updateLinkStudiesButtonVisibility();
            renderLinkedStudiesPanel();
        }

        function getRegularWactTotalMs(allowance) {
            return laps.filter(isRegularElement).reduce((sum, lap) => {
                const st = getLapStats(lap, allowance);
                return sum + (st.standardTime || 0);
            }, 0);
        }

        function syncWactContributionToggleUI() {
            const btn = document.getElementById('wact-contrib-toggle');
            if (!btn) return;
            btn.classList.toggle('bg-amber-500', showWactContribution);
            btn.classList.toggle('text-zinc-950', showWactContribution);
            btn.classList.toggle('border-amber-400', showWactContribution);
            btn.classList.toggle('shadow-md', showWactContribution);
            btn.classList.toggle('shadow-amber-500/25', showWactContribution);
            btn.classList.toggle('bg-zinc-800', !showWactContribution);
            btn.classList.toggle('text-zinc-300', !showWactContribution);
            btn.classList.toggle('border-zinc-700', !showWactContribution);
            btn.setAttribute('aria-pressed', showWactContribution ? 'true' : 'false');
        }

        function toggleWactContribution() {
            showWactContribution = !showWactContribution;
            localStorage.setItem(WACT_CONTRIB_PREF_KEY, showWactContribution ? '1' : '0');
            syncWactContributionToggleUI();
            renderLaps();
        }

        const TOAST_STYLES = {
            success: 'bg-emerald-600 text-white',
            info: 'bg-zinc-700 text-zinc-100 border border-zinc-600',
            warn: 'bg-amber-500 text-zinc-950',
            error: 'bg-red-600 text-white'
        };

        function formatToastMessage(message) {
            if (Array.isArray(message)) return message.join(' · ');
            return String(message).replace(/\n+/g, ' · ');
        }

        function showToast(message, type = 'success') {
            let el = document.getElementById('stdwork-toast');
            if (!el) {
                el = document.createElement('div');
                el.id = 'stdwork-toast';
                el.setAttribute('role', 'status');
                el.setAttribute('aria-live', 'polite');
                document.body.appendChild(el);
            }
            el.textContent = formatToastMessage(message);
            el.className = [
                'fixed left-1/2 -translate-x-1/2 z-[200] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl',
                'transition-all duration-300 max-w-[90vw] text-center',
                TOAST_STYLES[type] || TOAST_STYLES.info
            ].join(' ');
            el.style.bottom = 'max(1.5rem, env(safe-area-inset-bottom, 0px))';
            el.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
            clearTimeout(el._hideTimer);
            const duration = type === 'warn' || type === 'error' ? 4200 : 3200;
            el._hideTimer = setTimeout(() => {
                el.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
            }, duration);
        }

        function isStandaloneDisplay() {
            return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        }

        function isIosDevice() {
            return /iPad|iPhone|iPod/.test(navigator.userAgent)
                || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function syncOfflineDataToSw() {
            if (!('serviceWorker' in navigator)) return;
            const controller = navigator.serviceWorker.controller;
            if (!controller) return;
            try {
                controller.postMessage({
                    type: 'CACHE_OFFLINE_DATA',
                    payload: {
                        version: APP_VERSION,
                        syncedAt: Date.now(),
                        areas,
                        studies,
                        users,
                        notifications,
                        deletedStudies
                    }
                });
            } catch (_) { /* SW not ready */ }
        }

        function updateOfflineIndicator() {
            const el = document.getElementById('offline-indicator');
            if (!el) return;
            el.classList.toggle('hidden', navigator.onLine);
        }

        function dismissInstallBanner() {
            localStorage.setItem(PWA_INSTALL_DISMISS_KEY, '1');
            const banner = document.getElementById('pwa-install-banner');
            if (banner) banner.classList.add('hidden');
        }

        function dismissFirstVisitNote() {
            try {
                localStorage.setItem(FIRST_VISIT_NOTE_DISMISS_KEY, '1');
            } catch (_) { /* private browsing — hide for this session */ }
            const note = document.getElementById('login-first-visit-note');
            if (note) note.classList.add('hidden');
        }

        function maybeShowFirstVisitNote() {
            const note = document.getElementById('login-first-visit-note');
            if (!note) return;
            let dismissed = false;
            try {
                dismissed = localStorage.getItem(FIRST_VISIT_NOTE_DISMISS_KEY) === '1';
            } catch (_) { /* show note when storage unavailable */ }
            note.classList.toggle('hidden', dismissed);
        }

        function maybeShowInstallBanner() {
            if (isStandaloneDisplay()) return;
            if (localStorage.getItem(PWA_INSTALL_DISMISS_KEY) === '1') return;
            const banner = document.getElementById('pwa-install-banner');
            if (!banner) return;

            const iosHint = document.getElementById('pwa-install-ios-hint');
            const androidHint = document.getElementById('pwa-install-android-hint');
            const androidBtn = document.getElementById('pwa-install-android-btn');

            if (isIosDevice()) {
                iosHint?.classList.remove('hidden');
                androidHint?.classList.add('hidden');
                androidBtn?.classList.add('hidden');
                banner.classList.remove('hidden');
            } else if (deferredInstallPrompt) {
                iosHint?.classList.add('hidden');
                androidHint?.classList.remove('hidden');
                androidBtn?.classList.remove('hidden');
                banner.classList.remove('hidden');
            }
        }

        async function triggerPwaInstall() {
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            const { outcome } = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            if (outcome === 'accepted') dismissInstallBanner();
        }

        async function tryRestoreFromSwSnapshot() {
            if (!('serviceWorker' in navigator)) return;
            const needsStudies = !localStorage.getItem('timetrack_studies_v20');
            const needsAreas = !localStorage.getItem('timetrack_areas_v20');
            const needsUsers = !localStorage.getItem('timetrack_users_v20');
            if (!needsStudies && !needsAreas && !needsUsers) return;

            try {
                const res = await fetch('./__offline-data__/snapshot.json');
                if (!res.ok) return;
                const snap = await res.json();
                if (needsAreas && Array.isArray(snap.areas)) areas = snap.areas;
                if (needsStudies && Array.isArray(snap.studies)) {
                    studies = snap.studies.map(s => ({ ...s, status: s.status || 'draft' }));
                }
                if (needsUsers && Array.isArray(snap.users)) users = snap.users;
                if (!localStorage.getItem('timetrack_notifications_v20') && Array.isArray(snap.notifications)) {
                    notifications = snap.notifications;
                }
                if (!localStorage.getItem('timetrack_deleted_studies_v20') && Array.isArray(snap.deletedStudies)) {
                    deletedStudies = snap.deletedStudies;
                }
                saveToStorage();
            } catch (_) { /* no snapshot available */ }
        }

        function initPwaSupport() {
            updateOfflineIndicator();
            window.addEventListener('online', updateOfflineIndicator);
            window.addEventListener('offline', updateOfflineIndicator);

            window.addEventListener('beforeinstallprompt', (e) => {
                e.preventDefault();
                deferredInstallPrompt = e;
                maybeShowInstallBanner();
            });

            window.addEventListener('appinstalled', () => {
                dismissInstallBanner();
                showToast('TimeTrack installed', 'success');
            });

            if (isIosDevice() && !isStandaloneDisplay()) {
                setTimeout(maybeShowInstallBanner, 2500);
            }

            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then(() => {
                    syncOfflineDataToSw();
                    tryRestoreFromSwSnapshot();
                });
                navigator.serviceWorker.addEventListener('controllerchange', syncOfflineDataToSw);
            }
        }

        function registerServiceWorker() {
            if (!('serviceWorker' in navigator)) return;
            const doRegister = () => {
                navigator.serviceWorker.register('./sw.js?v=' + APP_VERSION).then((reg) => {
                    reg.update().catch(() => {});
                    document.addEventListener('visibilitychange', () => {
                        if (!document.hidden) reg.update().catch(() => {});
                    });
                }).catch(() => {});
            };
            if (document.readyState === 'complete') doRegister();
            else window.addEventListener('load', doRegister);
        }

        function getAppShareUrl() {
            if (window.location.protocol === 'file:') {
                return 'https://mck3nz1chantz-stack.github.io/TimeTrack-App/TimeTrackv4.html';
            }
            const url = new URL(window.location.href);
            let path = url.pathname;
            const legacyEntry = /\/(?:index\.html|TimeTrackv4\.html)$/i.test(path);
            const folderRoot = /\/TimeTrack-App\/?$/i.test(path);
            if (legacyEntry || folderRoot) {
                const base = path.replace(/\/[^/]*$/, '').replace(/\/?$/, '');
                path = `${base}/${APP_SHARE_ENTRY_FILE}`;
            }
            url.pathname = path;
            url.hash = '';
            url.search = '';
            return url.toString();
        }

        async function renderShareAppQr(url) {
            const canvas = document.getElementById('share-app-qr');
            const fallback = document.getElementById('share-app-qr-fallback');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (typeof QRCode === 'undefined') {
                if (fallback) {
                    fallback.textContent = 'QR code unavailable offline — use Copy link.';
                    fallback.classList.remove('hidden');
                }
                return;
            }
            try {
                await QRCode.toCanvas(canvas, url, {
                    width: 200,
                    margin: 1,
                    color: { dark: '#18181b', light: '#ffffff' },
                    errorCorrectionLevel: 'M'
                });
                if (fallback) fallback.classList.add('hidden');
            } catch (err) {
                console.warn('Share QR render failed:', err);
                if (fallback) {
                    fallback.textContent = 'Could not draw QR code — copy the link instead.';
                    fallback.classList.remove('hidden');
                }
            }
        }

        function syncShareAppModal() {
            const url = getAppShareUrl();
            const input = document.getElementById('share-app-url');
            if (input) input.value = url;

            const nativeBtn = document.getElementById('share-app-native-btn');
            if (nativeBtn) {
                const canShare = typeof navigator.share === 'function';
                nativeBtn.classList.toggle('hidden', !canShare);
                nativeBtn.classList.toggle('flex', canShare);
            }

            const fileHint = document.getElementById('share-app-file-hint');
            if (fileHint) fileHint.classList.toggle('hidden', window.location.protocol !== 'file:');

            renderShareAppQr(url);
        }

        function openShareAppModal() {
            const modal = document.getElementById('share-app-modal');
            if (!modal) return;
            syncShareAppModal();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeShareAppModal() {
            const modal = document.getElementById('share-app-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        async function copyAppShareLink() {
            const url = getAppShareUrl();
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(url);
                } else {
                    throw new Error('clipboard unavailable');
                }
                showToast('App link copied');
            } catch {
                const input = document.getElementById('share-app-url');
                if (input) {
                    input.focus();
                    input.select();
                    input.setSelectionRange(0, url.length);
                    try {
                        document.execCommand('copy');
                        showToast('App link copied');
                    } catch {
                        showToast('Select the link and copy manually', 'info');
                    }
                }
            }
        }

        async function shareAppNative() {
            const url = getAppShareUrl();
            if (typeof navigator.share !== 'function') {
                copyAppShareLink();
                return;
            }
            try {
                await navigator.share({
                    title: APP_NAME,
                    text: 'Open TimeTrack on your phone or tablet',
                    url
                });
            } catch (err) {
                if (err?.name !== 'AbortError') copyAppShareLink();
            }
        }

        function getStationLabel(study) {
            const s = (study?.station || '').trim();
            return s || 'Unspecified';
        }

        function groupStudiesByStation(areaStudies) {
            const groups = {};
            areaStudies.forEach(study => {
                const key = getStationLabel(study);
                if (!groups[key]) groups[key] = [];
                groups[key].push(study);
            });
            return groups;
        }

        function persistCaptureStudyFields() {
            if (isReadOnlyMode()) return;
            if (captureStudyId) {
                const study = studies.find(s => s.id === captureStudyId);
                if (study) {
                    study.station = document.getElementById('station-input')?.value?.trim() || '';
                    Object.assign(study, getCaptureMetaFields());
                    study.workInstructions = JSON.parse(JSON.stringify(workInstructions));
                    study.childStudyRefs = normalizeChildStudyRefs(captureChildStudyRefs);
                    study.studyType = study.childStudyRefs.length > 0 ? 'composite' : 'atomic';
                    if (isIgnitionReadyMode()) {
                        const mapping = getScadaMappingFromUI();
                        if (mapping) study.scadaMapping = mapping;
                        else delete study.scadaMapping;
                    }
                }
            }
            saveToStorage();
        }

        function syncWorkInstructionsCollapseIcon(collapsed) {
            const iconWrap = document.getElementById('work-instructions-collapse-icon');
            if (!iconWrap) return;
            const icon = iconWrap.querySelector('i');
            if (!icon) return;
            icon.classList.toggle('fa-chevron-down', !collapsed);
            icon.classList.toggle('fa-chevron-up', collapsed);
        }

        function initWorkInstructionsCollapse() {
            const body = document.getElementById('work-instructions-body');
            if (!body) return;
            let stored = localStorage.getItem('timetrack_wi_collapsed');
            if (stored === null) stored = '1';
            const collapsed = stored === '1';
            body.classList.toggle('hidden', collapsed);
            syncWorkInstructionsCollapseIcon(collapsed);
            syncWorkInstructionsSectionVisibility();
            updateCaptureWorkInstructionsBadge();
        }

        function toggleWorkInstructionsSection(forceExpand) {
            const body = document.getElementById('work-instructions-body');
            if (!body) return;
            if (forceExpand === true) body.classList.remove('hidden');
            else if (forceExpand === false) body.classList.add('hidden');
            else body.classList.toggle('hidden');
            const collapsed = body.classList.contains('hidden');
            localStorage.setItem('timetrack_wi_collapsed', collapsed ? '1' : '0');
            syncWorkInstructionsCollapseIcon(collapsed);
            syncWorkInstructionsSectionVisibility();
        }

        function renderWorkInstructions() {
            const list = document.getElementById('work-instructions-list');
            const addBtn = document.getElementById('add-work-instruction-btn');
            if (!list) return;

            const readOnly = isReadOnlyMode();
            syncCaptureMetaReadOnly();
            if (addBtn) addBtn.classList.toggle('hidden', readOnly);

            list.innerHTML = '';
            updateCaptureWorkInstructionsBadge();
            syncWorkInstructionsSectionVisibility();
            if (workInstructions.length === 0) {
                list.innerHTML = '<div class="text-sm text-zinc-500 py-2">No work instructions yet. Add operator steps below (optional).</div>';
                return;
            }

            workInstructions.forEach((instr, idx) => {
                const card = document.createElement('div');
                card.className = 'wi-card bg-zinc-950 border border-zinc-800 rounded-2xl p-4';
                const imageBlock = instr.imageBase64
                    ? `<div class="mt-3 flex flex-wrap items-start gap-2">
                        <img src="${instr.imageBase64}" alt="Instruction ${idx + 1}" class="wi-image-preview">
                        ${readOnly ? '' : `<button type="button" onclick="removeWorkInstructionImage('${instr.id}')" class="text-xs px-3 py-2 text-red-400 hover:text-red-300 rounded-xl min-h-[44px]">Remove image</button>`}
                       </div>`
                    : (readOnly ? '' : `<div class="mt-3">
                        <label class="text-[10px] text-zinc-500 block mb-1">Optional image</label>
                        <input type="file" accept="image/*" onchange="onWorkInstructionImage('${instr.id}', event)" class="text-xs w-full min-h-[44px]">
                       </div>`);

                card.innerHTML = `
                    <div class="flex justify-between items-center gap-2 mb-2">
                        <span class="text-xs font-medium text-zinc-400">Step ${idx + 1}</span>
                        ${readOnly ? '' : `<button type="button" onclick="deleteWorkInstruction('${instr.id}')" class="text-xs px-3 py-2 text-red-400 hover:text-red-300 rounded-xl min-h-[44px]" aria-label="Delete instruction"><i class="fa-solid fa-trash"></i></button>`}
                    </div>
                    ${readOnly ? '' : `<div class="wi-toolbar flex gap-1 mb-2">
                        <button type="button" onmousedown="event.preventDefault()" onclick="formatWorkInstruction('${instr.id}', 'bold')" class="px-3 py-2 text-xs rounded-lg border border-zinc-700 min-h-[44px] min-w-[44px]" title="Bold"><i class="fa-solid fa-bold"></i></button>
                        <button type="button" onmousedown="event.preventDefault()" onclick="formatWorkInstruction('${instr.id}', 'italic')" class="px-3 py-2 text-xs rounded-lg border border-zinc-700 min-h-[44px] min-w-[44px]" title="Italic"><i class="fa-solid fa-italic"></i></button>
                    </div>`}
                    <div contenteditable="${!readOnly}" class="wi-editor px-3 py-2 rounded-xl border border-zinc-700 text-sm outline-none" data-id="${instr.id}">${instr.html || ''}</div>
                    ${imageBlock}
                `;
                list.appendChild(card);

                if (!readOnly) {
                    const editor = card.querySelector('.wi-editor');
                    editor.addEventListener('blur', () => {
                        const item = workInstructions.find(w => w.id === instr.id);
                        if (item) {
                            item.html = editor.innerHTML;
                            persistCaptureStudyFields();
                        }
                    });
                }
            });
        }

        function addWorkInstruction() {
            if (isReadOnlyMode()) return;
            workInstructions.push({ id: 'wi_' + Date.now(), html: '', imageBase64: null });
            renderWorkInstructions();
            persistCaptureStudyFields();
            toggleWorkInstructionsSection(true);
        }

        function deleteWorkInstruction(id) {
            if (isReadOnlyMode()) return;
            if (!confirm('Delete this instruction step?')) return;
            workInstructions = workInstructions.filter(w => w.id !== id);
            renderWorkInstructions();
            persistCaptureStudyFields();
        }

        function formatWorkInstruction(id, cmd) {
            if (isReadOnlyMode()) return;
            const editor = document.querySelector(`.wi-editor[data-id="${id}"]`);
            if (!editor) return;
            editor.focus();
            document.execCommand(cmd, false, null);
            const item = workInstructions.find(w => w.id === id);
            if (item) {
                item.html = editor.innerHTML;
                persistCaptureStudyFields();
            }
        }

        function onWorkInstructionImage(id, event) {
            if (isReadOnlyMode()) return;
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 800000) {
                showToast('Image is too large. Please use a photo under 800 KB to avoid filling browser storage.', 'warn');
                event.target.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const item = workInstructions.find(w => w.id === id);
                if (item) {
                    item.imageBase64 = reader.result;
                    renderWorkInstructions();
                    persistCaptureStudyFields();
                }
            };
            reader.readAsDataURL(file);
        }

        function removeWorkInstructionImage(id) {
            if (isReadOnlyMode()) return;
            const item = workInstructions.find(w => w.id === id);
            if (item) {
                item.imageBase64 = null;
                renderWorkInstructions();
                persistCaptureStudyFields();
            }
        }

        function updateOEEPerformanceCard() {
            const perfEl = document.getElementById('oee-performance');
            const detailEl = document.getElementById('oee-detail');
            if (!perfEl || !detailEl) return;

            const wact = getCurrentWACT();
            const takt = getLiveTaktSeconds();

            if (wact > 0 && takt > 0) {
                const performance = Math.round((takt / wact) * 100);
                perfEl.textContent = performance + '%';

                if (performance >= 95) {
                    perfEl.className = 'font-mono font-semibold text-base leading-tight text-emerald-400';
                    detailEl.textContent = 'Station meets Takt — good capability';
                } else if (performance >= 85) {
                    perfEl.className = 'font-mono font-semibold text-base leading-tight text-amber-400';
                    detailEl.textContent = 'Station close to Takt — monitor';
                } else {
                    perfEl.className = 'font-mono font-semibold text-base leading-tight text-red-400';
                    detailEl.textContent = 'Station behind Takt — review elements';
                }
            } else {
                perfEl.textContent = '—';
                perfEl.className = 'font-mono font-semibold text-base leading-tight text-emerald-400';
                detailEl.textContent = 'This station vs Takt';
            }
        }

        function computeTaktSeconds(demand, shiftHrs, breaksMin) {
            if (demand <= 0 || shiftHrs <= 0) return null;
            const availableSec = (shiftHrs * 3600) - (breaksMin * 60);
            if (availableSec <= 0) return null;
            return Math.round(availableSec / demand);
        }

        function getStudyLocalWACT(study) {
            const allowance = study.allowancePct || 12;
            if (study.workflowMode === 'cycles' && study.cycleTimes?.length > 0) {
                const avg = study.cycleTimes.reduce((a, b) => a + b, 0) / study.cycleTimes.length;
                return getStandardTime(Math.round(avg), allowance);
            }
            if (study.laps?.length > 0) {
                let total = 0;
                let hasObs = false;
                study.laps.forEach(lap => {
                    if (!isRegularElement(lap)) return;
                    const st = calculateStats(lap.observations || []);
                    if (st.count > 0) {
                        hasObs = true;
                        total += getStandardTime(st.avg, allowance);
                    }
                });
                if (hasObs) return total;
            }
            return study.totalTime > 0 ? Math.round(study.totalTime) : 0;
        }

        function getStudyWACT(study, visited = new Set()) {
            if (!study) return 0;
            const studyId = Number(study.id);
            if (visited.has(studyId)) return 0;
            visited.add(studyId);

            const local = getStudyLocalWACT(study);
            const refs = study.childStudyRefs || [];
            if (!refs.length) return local;

            let childTotal = 0;
            normalizeChildStudyRefs(refs).forEach(ref => {
                const child = resolveChildStudy(ref.studyId);
                if (child) childTotal += getStudyWACT(child, visited);
            });
            return local + childTotal;
        }

        function getStudyMetrics(study) {
            const isComposite = getStudyType(study) === 'composite';
            const wactSec = isComposite ? getStudyWACT(study) : (study.metrics?.wactSec ?? getStudyWACT(study));
            const taktSec = study.metrics?.taktSec ?? null;
            let headroomPct = study.metrics?.headroomPct ?? null;
            if (wactSec > 0 && taktSec > 0) {
                headroomPct = isComposite
                    ? Math.round((1 - wactSec / taktSec) * 100)
                    : (headroomPct ?? Math.round((1 - wactSec / taktSec) * 100));
            }
            return { wactSec, taktSec, headroomPct };
        }

        function getCurrentLocalWACT() {
            const allowance = getAllowance();
            if (workflowMode === 'cycles' && cycleTimes.length > 0) {
                const avg = cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length;
                return getStandardTime(Math.round(avg), allowance);
            }
            if (laps.length > 0) {
                let total = 0;
                let hasObs = false;
                laps.forEach(lap => {
                    if (!isRegularElement(lap)) return;
                    const st = calculateStats(lap.observations || []);
                    if (st.count > 0) {
                        hasObs = true;
                        total += getStandardTime(st.avg, allowance);
                    }
                });
                if (hasObs) return total;
            }
            return elapsedTime > 0 ? Math.round(elapsedTime) : 0;
        }

        function getCaptureWACTBreakdown() {
            const localMs = getCurrentLocalWACT();
            let linkedMs = 0;
            normalizeChildStudyRefs(captureChildStudyRefs).forEach(ref => {
                const child = resolveChildStudy(ref.studyId);
                if (child) linkedMs += getStudyWACT(child);
            });
            return { localMs, linkedMs, totalMs: localMs + linkedMs };
        }

        function getCurrentWACT() {
            const breakdown = getCaptureWACTBreakdown();
            return breakdown.totalMs;
        }

        function updateCopyTemplateButtonVisibility() {
            const btn = document.getElementById('copy-template-btn');
            if (!btn) return;
            const hasStudies = studies.length > 0;
            const isElementsMode = workflowMode === 'elements';
            const canEdit = !isReadOnlyMode();
            btn.classList.toggle('hidden', !(hasStudies && isElementsMode && canEdit));
        }

        // ==================== 8. RENDERING - LAPS / ELEMENTS ====================
        function renderLaps() {
            const tbody = document.getElementById('laps-body');
            if (!tbody) return;
            tbody.innerHTML = '';

            const isCycleMode = workflowMode === 'cycles';
            const readOnly = isReadOnlyMode();
            const allowance = getAllowance();
            const totalWactMs = showWactContribution ? getRegularWactTotalMs(allowance) : 0;

            laps.forEach((lap, index) => {
                const stats = calculateStats(lap.observations || []);
                const lapStats = getLapStats(lap, allowance);
                const hasObservations = stats.count > 0;
                const standardTime = lapStats.standardTime || 0;
                const workType = lap.workType || 'regular';
                const isNonRegular = workType !== 'regular';

                // Variance badge — obs variability (range as % of avg). High values = good Kaizen candidates.
                let varianceHTML = `<span class="text-xs text-zinc-500">—</span>`;
                if (hasObservations && stats.count >= 2 && stats.avg > 0) {
                    const rangePct = computeFluctPct(stats.min, stats.max, stats.avg);
                    const colorClass = rangePct > 25 ? 'text-red-400' : (rangePct > 12 ? 'text-amber-400' : 'text-emerald-400');
                    varianceHTML = `<div class="variance-badge ${colorClass} bg-zinc-950 border border-zinc-700" title="FLUCT % (range ÷ avg)">${rangePct}%</div>`;
                } else if (hasObservations) {
                    varianceHTML = `<div class="variance-badge text-zinc-400 bg-zinc-950 border border-zinc-700">1 obs</div>`;
                }

                const lowHigh = hasObservations
                    ? `${formatTime(stats.min)} / ${formatTime(stats.max)}`
                    : '— / —';

                const tr = document.createElement('tr');
                const isNextElementLap = isCycleMode && index === cycleElementLapIndex && cycleElementLapIndex < laps.length;
                const isProcessBlockEl = isProcessBlockElementName(lap.name);
                tr.className = `hover:bg-zinc-800/60${isNonRegular ? ' bg-amber-950/20' : ''}${isProcessBlockEl ? ' border-l-2 border-l-violet-600/60' : ''}${isNextElementLap ? ' bg-amber-500/10 ring-1 ring-inset ring-amber-500/40' : ''}`;

                const canEditName = !readOnly;
                const deleteButton = (readOnly || isCycleMode) ? '' :
                    `<button onclick="deleteElement(${index})" class="inline-flex items-center justify-center text-xs px-2 py-1.5 text-red-400 hover:text-red-500 min-h-[44px] min-w-[44px]" title="Delete element" aria-label="Delete element"><i class="fa-solid fa-trash"></i></button>`;

                const typeSelect = (readOnly || isCycleMode) ?
                    `<span class="text-[10px] uppercase tracking-wide text-zinc-500">${workType === 'regular' ? '—' : workType}</span>` :
                    `<select onchange="setElementWorkType(${index}, this.value)" class="element-type-select bg-zinc-950 border border-zinc-700 rounded-lg px-1.5 py-1 text-[10px] min-h-[44px] max-w-[6.5rem]" title="Mark periodic or change-over work (excluded from WACT)">
                        <option value="regular" ${workType === 'regular' ? 'selected' : ''}>Regular</option>
                        <option value="periodic" ${workType === 'periodic' ? 'selected' : ''}>Periodic</option>
                        <option value="changeover" ${workType === 'changeover' ? 'selected' : ''}>Change-over</option>
                    </select>`;

                const goalStatus = isRegularElement(lap) ? getLapGoalStatus(lap, allowance) : null;
                const goalBadge = formatGoalBadgeHtml(goalStatus);
                const vaCat = normalizeVaCategory(lap.vaCategory);
                const mobileVaChip = isRegularElement(lap) ? renderVaTermChip(vaCat) : '';
                const mobileSummary = `<div class="sm:hidden text-[10px] text-zinc-500 font-mono mt-1 leading-snug flex flex-wrap items-center gap-1.5">${mobileVaChip ? `${mobileVaChip} · ` : ''}Split ${formatTime(lap.split)} · Low/High ${lowHigh} · Std ${hasObservations ? formatTime(standardTime) : '—'}${goalBadge ? ` ${goalBadge}` : ''}</div>`;
                const desktopGoalBadge = goalBadge ? `<div class="hidden sm:block mt-1">${goalBadge}</div>` : '';
                let vaHTML = '';
                if (isRegularElement(lap)) {
                    vaHTML = renderVaFieldControl(index, vaCat, readOnly, isCycleMode);
                } else {
                    vaHTML = `<span class="text-[10px] text-zinc-600">—</span>`;
                }

                const hasStdWorkNotes = !!(lap.keyPoints?.trim() || lap.reasonsWhy?.trim());
                const stdWorkBtn = isRegularElement(lap)
                    ? `<button type="button" onclick="toggleLapStdWorkRow(${index})" class="inline-flex items-center justify-center text-xs px-2 py-1.5 rounded-xl border min-h-[44px] min-w-[44px] ${hasStdWorkNotes ? 'border-amber-500/50 text-amber-400 bg-amber-950/20' : 'border-zinc-700 text-zinc-400 bg-zinc-800 hover:bg-zinc-700'}" title="Key Points & Reasons Why" aria-label="Key Points and Reasons Why"><i class="fa-solid fa-list-check"></i></button>`
                    : '';

                let contribHTML = '';
                if (showWactContribution && isRegularElement(lap) && hasObservations && totalWactMs > 0) {
                    const pct = Math.round((standardTime / totalWactMs) * 100);
                    contribHTML = `<div class="mt-1.5 flex items-center gap-2 max-w-[12rem]" title="${pct}% of total WACT">
                        <div class="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden min-w-[3rem]">
                            <div class="h-full bg-amber-500 rounded-full" style="width:${pct}%"></div>
                        </div>
                        <span class="text-[10px] text-zinc-500 font-mono shrink-0">${pct}%</span>
                    </div>`;
                }

                tr.innerHTML = `
                    <td class="py-2 px-2 sm:py-3 sm:px-5 font-mono text-amber-400 w-8 sm:w-10">${lap.number}</td>
                    <td class="py-2 px-2 sm:py-3 sm:px-5 min-w-0">
                        <div contenteditable="${canEditName}" class="element-name px-2 sm:px-3 py-1.5 rounded-lg border border-transparent hover:border-zinc-700 focus:border-amber-500 min-h-[44px] outline-none text-xs sm:text-sm" data-index="${index}">${lap.name || ''}</div>
                        <div class="mt-1 flex items-center gap-2">
                            <label class="sr-only" for="lap-part-${index}">Part number</label>
                            <input id="lap-part-${index}" type="text" ${readOnly ? 'disabled' : ''} value="${escapeHtml(getLapPartNumber(lap))}" placeholder="Part # (optional)" onchange="updateLapPartNumber(${index}, this.value)" class="w-full max-w-[12rem] bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-[11px] font-mono text-zinc-300 min-h-[44px]" title="Part or SKU for this element">
                        </div>
                        ${contribHTML}
                        ${desktopGoalBadge}
                        ${mobileSummary}
                    </td>
                    <td class="hidden sm:table-cell py-2 px-2 sm:py-3 sm:px-5">${typeSelect}</td>
                    <td class="hidden sm:table-cell py-2 px-2 sm:py-3 sm:px-5">${vaHTML}</td>
                    <td class="hidden sm:table-cell py-2 px-2 sm:py-3 sm:px-5 font-mono">${formatTime(lap.split)}</td>
                    <td class="hidden md:table-cell py-2 px-2 sm:py-3 sm:px-5 font-mono text-xs text-zinc-400">${lowHigh}</td>
                    <td class="py-2 px-2 sm:py-3 sm:px-5 font-mono text-emerald-400">${hasObservations ? formatTime(standardTime) : '—'}</td>
                    <td class="hidden sm:table-cell py-2 px-2 sm:py-3 sm:px-5">${varianceHTML}</td>
                    <td class="py-2 px-2 sm:py-3 sm:px-5 text-right whitespace-nowrap">
                        ${stdWorkBtn}
                        <button onclick="openElementalModal(${index})" class="inline-flex items-center justify-center text-xs px-2 sm:px-3 py-1.5 bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 rounded-xl mr-1 min-h-[44px] min-w-[44px]" title="${readOnly ? 'View element details' : 'Time observations for this element'}" aria-label="${readOnly ? 'View element details' : 'Time observations'}"><i class="fa-solid fa-${readOnly ? 'eye' : 'clock'}"></i></button>
                        ${deleteButton}
                    </td>
                `;
                tbody.appendChild(tr);

                if (isRegularElement(lap)) {
                    const stdWorkRow = document.createElement('tr');
                    stdWorkRow.id = `lap-stdwork-row-${index}`;
                    stdWorkRow.className = 'hidden bg-zinc-950/60';
                    const kpVal = escapeStdDocHtml(lap.keyPoints || '');
                    const rwVal = escapeStdDocHtml(lap.reasonsWhy || '');
                    const fieldDisabled = readOnly ? 'disabled' : '';
                    const voiceBtn = readOnly ? '' : (field) =>
                        `<button type="button" onclick="startVoiceToField('lap-${field}-${index}')" class="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-amber-500/20 border border-zinc-700 text-zinc-400" title="Voice input" aria-label="Voice input for ${field}"><i class="fa-solid fa-microphone"></i></button>`;
                    stdWorkRow.innerHTML = `
                        <td colspan="9" class="py-3 px-3 sm:px-5">
                            <div class="text-[10px] font-semibold tracking-widest text-amber-400 mb-2">KEY POINTS &amp; REASONS WHY</div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label class="text-[10px] text-zinc-500 block mb-1" for="lap-keyPoints-${index}">Key Points (method / safety / quality)</label>
                                    <div class="flex gap-2">
                                        <textarea id="lap-keyPoints-${index}" rows="2" ${fieldDisabled} onchange="updateLapStdWorkField(${index}, 'keyPoints', this.value)" class="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-sm min-h-[52px] resize-y" placeholder="Grip here, verify torque, PPE…">${kpVal}</textarea>
                                        ${readOnly ? '' : voiceBtn('keyPoints')}
                                    </div>
                                </div>
                                <div>
                                    <label class="text-[10px] text-zinc-500 block mb-1" for="lap-reasonsWhy-${index}">Reasons Why (why this exact method)</label>
                                    <div class="flex gap-2">
                                        <textarea id="lap-reasonsWhy-${index}" rows="2" ${fieldDisabled} onchange="updateLapStdWorkField(${index}, 'reasonsWhy', this.value)" class="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-sm min-h-[52px] resize-y" placeholder="Prevents misassembly, reduces rework…">${rwVal}</textarea>
                                        ${readOnly ? '' : voiceBtn('reasonsWhy')}
                                    </div>
                                </div>
                            </div>
                            <div class="sm:hidden mt-2">${vaHTML}</div>
                        </td>`;
                    tbody.appendChild(stdWorkRow);
                }

                if (canEditName) {
                    const nameEl = tr.querySelector('.element-name');
                    nameEl.addEventListener('blur', () => {
                        laps[index].name = nameEl.textContent.trim();
                        saveToStorage();
                    });
                    nameEl.addEventListener('keydown', e => {
                        if (e.key === 'Enter') nameEl.blur();
                    });
                }
            });

            updateStats();
            updateFinalizeSection();
            refreshTAKT();
            updateOEEPerformanceCard();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
            renderCycleObservations();
            renderPeriodicWork();
            updateCycleElementLapUI();
            syncCaptureMetaReadOnly();
        }

        function getElementCycleTotal() {
            if (!laps.length) return 0;
            return laps.reduce((sum, l) => sum + (l.split || 0), 0);
        }

        function renderCycleObservations() {
            const section = document.getElementById('cycle-observations-section');
            const list = document.getElementById('cycle-list');
            const summary = document.getElementById('cycle-standard-summary');
            if (!section || !list) return;

            const elementCycleTotal = getElementCycleTotal();
            const pendingElementCycle = workflowMode === 'cycles' && cycleTimes.length === 0 &&
                (elementCycleTotal > 0 || elapsedTime > 0);

            if (workflowMode !== 'cycles' && cycleTimes.length === 0) {
                section.classList.add('hidden');
                return;
            }
            section.classList.remove('hidden');

            const countEl = document.getElementById('cycle-count');
            if (countEl) {
                countEl.textContent = cycleTimes.length > 0
                    ? `${cycleTimes.length} cycle${cycleTimes.length === 1 ? '' : 's'}`
                    : (pendingElementCycle ? 'Element cycle ready' : '0 cycles');
            }

            list.innerHTML = '';

            if (pendingElementCycle) {
                const pendingTime = elapsedTime > 0 ? elapsedTime : elementCycleTotal;
                const hint = document.createElement('div');
                hint.className = 'text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800 rounded-2xl p-3 mb-2';
                hint.innerHTML = `<strong>Element cycle ready:</strong> ${formatTime(pendingTime)} — press <strong>RECORD CYCLE</strong> to save as Cycle #1.`;
                list.appendChild(hint);
            }

            const readOnly = isReadOnlyMode();
            cycleTimes.forEach((time, i) => {
                const div = document.createElement('div');
                div.className = 'flex justify-between px-3 py-1 hover:bg-zinc-800 rounded text-xs items-center';
                const label = (i === 0 && laps.length > 0) ? `Cycle ${i + 1} (from elements)` : `Cycle ${i + 1}`;
                const deleteBtn = readOnly ? '' :
                    `<button onclick="deleteCycleTime(${i}); event.stopImmediatePropagation()" class="text-red-400 hover:text-red-500 px-2 py-0.5">×</button>`;
                div.innerHTML = `<span>${label}: <span class="font-semibold">${formatTime(time)}</span></span>${deleteBtn}`;
                list.appendChild(div);
            });

            if (summary) {
                if (cycleTimes.length > 0) {
                    const avg = cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length;
                    const allowance = getAllowance();
                    const standard = getStandardTime(avg, allowance);
                    const avgEl = document.getElementById('cycle-avg-time');
                    const stdEl = document.getElementById('cycle-standard-time');
                    if (avgEl) avgEl.textContent = formatTime(Math.round(avg));
                    if (stdEl) stdEl.textContent = formatTime(standard) + ` (+${allowance}%)`;
                    summary.style.display = '';
                } else {
                    summary.style.display = 'none';
                }
            }

            updateFinalizeSection();
            refreshTAKT();
        }

        function deleteCycleTime(index) {
            if (isReadOnlyMode()) return;
            if (!confirm('Delete this cycle observation?')) return;
            cycleTimes.splice(index, 1);
            renderCycleObservations();
            updateStats();
            saveToStorage();
        }

        function updateStats() {
            const lapCountEl = document.getElementById('lap-count');
            const totalTimeEl = document.getElementById('total-time');
            const avgCycleEl = document.getElementById('avg-cycle');
            const fluctEl = document.getElementById('fluct-display');
            const fluctPctEl = document.getElementById('fluct-pct');

            if (lapCountEl) {
                lapCountEl.textContent = workflowMode === 'cycles'
                    ? (cycleTimes.length || (getElementCycleTotal() > 0 ? 1 : 0))
                    : laps.length;
            }

            const totalMs = elapsedTime || (isRunning ? Date.now() - startTime : 0);
            if (totalTimeEl) totalTimeEl.textContent = formatTime(totalMs);

            const wactMs = getCurrentWACT();
            if (wactMs > 0 && avgCycleEl) {
                avgCycleEl.textContent = formatTime(wactMs);
            } else if (workflowMode === 'cycles' && cycleTimes.length > 0) {
                const avg = cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length;
                if (avgCycleEl) avgCycleEl.textContent = formatTime(Math.round(avg));
            } else if (laps.length > 0) {
                let total = 0;
                let count = 0;
                laps.forEach(l => {
                    const st = calculateStats(l.observations || []);
                    if (st.count > 0) { total += st.avg; count++; }
                });
                if (count > 0 && avgCycleEl) avgCycleEl.textContent = formatTime(Math.round(total / count));
            } else if (avgCycleEl) {
                avgCycleEl.textContent = '—';
            }

            if (workflowMode === 'cycles' && cycleTimes.length > 1) {
                const avg = cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length;
                const max = Math.max(...cycleTimes);
                const min = Math.min(...cycleTimes);
                if (fluctEl) fluctEl.textContent = formatTime(max - min);
                if (fluctPctEl) fluctPctEl.textContent = 'FLUCT % ' + formatFluctPctDisplay(min, max, Math.round(avg));
            } else {
                if (fluctEl) fluctEl.textContent = '—';
                if (fluctPctEl) fluctPctEl.textContent = '';
            }
            syncCaptureStatLabel();
            updateCapturePeriodicBadge();
            updateCaptureGoalsStatus();
        }

        function updateCaptureGoalsStatus() {
            const el = document.getElementById('capture-goals-status');
            if (!el) return;
            const goals = getStudyGoalsFromUI();
            const allowance = getAllowance();
            const wactMs = getCurrentWACT();
            const wactSec = wactMs > 0 ? Math.round(wactMs / 1000) : null;
            const elementGoals = laps.filter(l => isRegularElement(l) && l.goalSec > 0).length;
            const parts = [];

            if (goals.processSec) {
                if (wactSec != null) {
                    const met = wactSec <= goals.processSec;
                    parts.push(`<span class="${met ? 'text-emerald-400' : 'text-red-400'} font-semibold">Process goal:</span> WACT ${wactSec}s vs ≤${goals.processSec}s`);
                } else {
                    parts.push(`<span class="text-zinc-300 font-semibold">Process goal:</span> ≤${goals.processSec}s (time elements to compare)`);
                }
            }
            if (goals.studySec) {
                let studyActualSec = null;
                if (workflowMode === 'cycles' && cycleTimes.length > 0) {
                    studyActualSec = Math.round(cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length / 1000);
                } else if (wactSec != null) {
                    studyActualSec = wactSec;
                }
                if (studyActualSec != null) {
                    const met = studyActualSec <= goals.studySec;
                    parts.push(`<span class="${met ? 'text-emerald-400' : 'text-red-400'} font-semibold">Study goal:</span> ${studyActualSec}s vs ≤${goals.studySec}s`);
                } else {
                    parts.push(`<span class="text-zinc-300 font-semibold">Study goal:</span> ≤${goals.studySec}s`);
                }
            }
            if (elementGoals > 0) {
                const metCount = laps.filter(l => {
                    const st = getLapGoalStatus(l, allowance);
                    return st && st.state === 'met';
                }).length;
                const timedGoals = laps.filter(l => {
                    const st = getLapGoalStatus(l, allowance);
                    return st && st.state !== 'pending';
                }).length;
                if (timedGoals > 0) {
                    parts.push(`<span class="text-zinc-300 font-semibold">Element goals:</span> ${metCount}/${timedGoals} met`);
                } else {
                    parts.push(`<span class="text-zinc-300 font-semibold">Element goals:</span> ${elementGoals} set`);
                }
            }

            const show = parts.length > 0;
            el.classList.toggle('hidden', !show);
            el.innerHTML = show ? parts.join(' · ') : '';
        }

        function updateFinalizeSection() {
            const section = document.getElementById('finalize-section');
            const submitBtn = document.getElementById('submit-approval-btn');
            const mobileBar = document.getElementById('capture-finalize-bar');
            const mobileSubmitBtn = document.getElementById('capture-finalize-submit-btn');
            const captureView = document.getElementById('view-capture');
            if (!section) return;
            const hasData = laps.length > 0 || cycleTimes.length > 0;
            const readOnly = isReadOnlyMode();
            const show = hasData && !readOnly;
            const captureVisible = captureView && !captureView.classList.contains('hidden');

            section.classList.toggle('hidden', !show);
            if (mobileBar) mobileBar.classList.toggle('hidden', !show || !captureVisible);
            if (captureView) captureView.classList.toggle('capture-finalize-pad', show && captureVisible);

            const studyForGate = captureStudyId ? studies.find(s => s.id === captureStudyId) : null;
            const canSubmit = !readOnly && currentUser && can('submit', currentUser, studyForGate || undefined);
            if (submitBtn) submitBtn.classList.toggle('hidden', !canSubmit || !hasData);
            if (mobileSubmitBtn) mobileSubmitBtn.classList.toggle('hidden', !canSubmit || !hasData);
        }

        // ==================== 9. TIMER LOGIC ====================
        function getPendingElementsSplitMs() {
            const currentElapsed = getMainTimerElapsed();
            const previousTotal = laps.reduce((sum, l) => sum + (l.split || 0), 0);
            return Math.max(0, currentElapsed - previousTotal);
        }

        function pushElementsModeLapFromSplit(splitTime) {
            if (splitTime <= 0) return false;
            laps.push({
                number: laps.length + 1,
                name: `Element ${laps.length + 1}`,
                split: splitTime,
                observations: [],
                workType: 'regular',
                ...defaultLapStdWorkFields()
            });
            return true;
        }

        function pauseMainTimerPreserveDisplay() {
            if (isRunning) {
                clearInterval(timerInterval);
                timerInterval = null;
                elapsedTime = Date.now() - startTime;
                isRunning = false;
                const btn = document.getElementById('start-pause-btn');
                const text = document.getElementById('start-pause-text');
                if (btn) {
                    btn.classList.remove('bg-red-600', 'hover:bg-red-500');
                    btn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
                }
                if (text) text.textContent = 'RESUME';
            }
            const display = document.getElementById('timer-display');
            if (display) display.textContent = formatTime(elapsedTime);
            updateStats();
        }

        function syncElementsFinalizedModeInstructions() {
            const instr = document.getElementById('mode-instructions');
            if (!instr || workflowMode !== 'elements') return;
            if (elementsDefineFinalized && laps.length > 0) {
                instr.innerHTML = `<strong>Elements complete</strong> — ${laps.length} element${laps.length === 1 ? '' : 's'} defined. Total time preserved on the timer. Switch to <strong>Time Cycles</strong> to record full cycles using this element list.`;
                instr.className = 'mb-4 px-4 py-3 rounded-2xl text-sm border border-violet-700/50 bg-violet-950/40 text-violet-100';
            }
        }

        function updateFinalizeElementsUI() {
            const btn = document.getElementById('finalize-elements-btn');
            const lapBtn = document.getElementById('lap-btn');
            const banner = document.getElementById('elements-complete-banner');
            const bannerText = document.getElementById('elements-complete-banner-text');
            const showElements = workflowMode === 'elements' && !isReadOnlyMode();

            if (btn) {
                btn.classList.toggle('hidden', !showElements || elementsDefineFinalized);
                const hasActivity = laps.length > 0 || getMainTimerElapsed() > 0 || isRunning;
                btn.disabled = !hasActivity;
                btn.classList.toggle('opacity-50', !hasActivity);
                btn.classList.toggle('cursor-not-allowed', !hasActivity);
            }

            if (lapBtn && showElements) {
                const lapLocked = elementsDefineFinalized;
                lapBtn.disabled = lapLocked;
                lapBtn.classList.toggle('opacity-50', lapLocked);
                lapBtn.classList.toggle('cursor-not-allowed', lapLocked);
            } else if (lapBtn) {
                lapBtn.disabled = false;
                lapBtn.classList.remove('opacity-50', 'cursor-not-allowed');
            }

            if (banner && bannerText) {
                const showBanner = showElements && elementsDefineFinalized && laps.length > 0;
                banner.classList.toggle('hidden', !showBanner);
                if (showBanner) {
                    bannerText.innerHTML = `<strong>${laps.length} element${laps.length === 1 ? '' : 's'} defined.</strong> Switch to <strong>Time Cycles</strong> above to record full cycles. Timer total is preserved — press RESUME only if you need to add more elements.`;
                }
            }

            syncElementsFinalizedModeInstructions();
        }

        function finalizeElementsTiming() {
            if (isReadOnlyMode() || workflowMode !== 'elements' || elementsDefineFinalized) return;

            const pendingSplit = getPendingElementsSplitMs();
            const hasElapsed = getMainTimerElapsed() > 0;

            if (laps.length === 0 && !hasElapsed) {
                showToast('Start the timer first, then use ELEMENT LAP or FINALIZE ELEMENTS as you complete each task.', 'info');
                return;
            }

            if (pendingSplit > 0) {
                pushElementsModeLapFromSplit(pendingSplit);
            } else if (laps.length === 0) {
                showToast('No element time to record — complete at least one element or press ELEMENT LAP as you go.', 'info');
                return;
            }

            pauseMainTimerPreserveDisplay();
            elementsDefineFinalized = true;
            renderLaps();
            saveToStorage();
            refreshTAKT();
            updateFinalizeElementsUI();
            triggerCaptureHaptic('finalize');
            showToast(`Elements complete — ${laps.length} defined. Switch to Time Cycles to record full cycles.`, 'success');
        }

        function toggleStartPause() {
            if (isReadOnlyMode()) return;
            const btn = document.getElementById('start-pause-btn');
            const text = document.getElementById('start-pause-text');

            if (!isRunning) {
                if (workflowMode === 'elements' && elementsDefineFinalized) {
                    elementsDefineFinalized = false;
                    updateFinalizeElementsUI();
                    const instr = document.getElementById('mode-instructions');
                    if (instr) {
                        instr.innerHTML = `<strong>Define Elements:</strong> Time each task element once. Use ELEMENT LAP to split. Add observations via the clock icon for avg + std dev.`;
                        instr.className = 'mb-4 px-4 py-3 rounded-2xl text-sm border bg-zinc-900 border-zinc-700 text-zinc-300';
                    }
                }
                startTime = Date.now() - elapsedTime;
                timerInterval = setInterval(updateMainTimer, 10);
                isRunning = true;
                if (btn) {
                    btn.classList.remove('bg-emerald-600', 'hover:bg-emerald-500');
                    btn.classList.add('bg-red-600', 'hover:bg-red-500');
                }
                if (text) text.textContent = 'PAUSE';
            } else {
                clearInterval(timerInterval);
                elapsedTime = Date.now() - startTime;
                isRunning = false;
                if (btn) {
                    btn.classList.remove('bg-red-600', 'hover:bg-red-500');
                    btn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
                }
                if (text) text.textContent = 'RESUME';
            }
            updateCycleElementLapUI();
            updateFinalizeElementsUI();
        }

        function updateMainTimer() {
            const display = document.getElementById('timer-display');
            if (display) {
                const current = Date.now() - startTime;
                display.textContent = formatTime(current);
            }
            if (workflowMode === 'cycles') updateCycleElementLapUI();
        }

        function getMainTimerElapsed() {
            if (isRunning) return Date.now() - startTime;
            return elapsedTime;
        }

        function resetCycleElementLapPointer() {
            cycleElementLapIndex = 0;
            cycleElementLapAnchor = 0;
            updateCycleElementLapUI();
        }

        function updateCycleElementLapUI() {
            const indicator = document.getElementById('cycle-element-lap-indicator');
            const elLapBtn = document.getElementById('element-lap-btn');
            const showCyclesExtras = workflowMode === 'cycles' && !isReadOnlyMode();

            if (elLapBtn) {
                elLapBtn.classList.toggle('hidden', !showCyclesExtras || laps.length === 0);
            }
            if (!indicator) return;

            if (!showCyclesExtras || laps.length === 0) {
                indicator.classList.add('hidden');
                return;
            }

            indicator.classList.remove('hidden');
            const numEl = document.getElementById('cycle-next-element-num');
            const totalEl = document.getElementById('cycle-next-element-total');
            const nameEl = document.getElementById('cycle-next-element-name');
            const statusEl = document.getElementById('cycle-next-element-status');

            if (totalEl) totalEl.textContent = laps.length;

            if (cycleElementLapIndex >= laps.length) {
                if (numEl) numEl.textContent = laps.length;
                if (nameEl) nameEl.textContent = '—';
                if (statusEl) statusEl.textContent = 'All elements logged this cycle — press RECORD CYCLE to finish.';
                if (elLapBtn) {
                    elLapBtn.disabled = true;
                    elLapBtn.classList.add('opacity-50', 'cursor-not-allowed');
                }
                return;
            }

            const nextLap = laps[cycleElementLapIndex];
            const isLastElement = laps.length > 1 && cycleElementLapIndex === laps.length - 1;
            if (elLapBtn) {
                const canLap = cycleElementLapIndex < laps.length && !isLastElement && getMainTimerElapsed() > cycleElementLapAnchor;
                elLapBtn.disabled = !canLap;
                elLapBtn.classList.toggle('opacity-50', !canLap);
                elLapBtn.classList.toggle('cursor-not-allowed', !canLap);
            }
            if (numEl) numEl.textContent = nextLap.number || (cycleElementLapIndex + 1);
            if (nameEl) nameEl.textContent = nextLap.name || `Element ${cycleElementLapIndex + 1}`;
            if (statusEl) {
                statusEl.textContent = isLastElement
                    ? 'Final element — press RECORD CYCLE to finish this cycle.'
                    : 'Tap RECORD ELEMENT to log a split for the current element.';
            }
            syncRecordElementButtonChrome();
        }

        function handleElementLapInCycles() {
            if (isReadOnlyMode() || workflowMode !== 'cycles') return;
            if (!laps.length) {
                showToast('Define elements first in Define Elements mode, then switch to Time Cycles.', 'info');
                return;
            }
            if (cycleElementLapIndex >= laps.length) return;
            if (!recordGuardAllows('element-lap-btn')) return;

            const currentElapsed = getMainTimerElapsed();
            const splitTime = currentElapsed - cycleElementLapAnchor;
            if (splitTime <= 0) return;

            const lap = laps[cycleElementLapIndex];
            if (!lap.observations) lap.observations = [];
            lap.observations.push(splitTime);

            cycleElementLapAnchor = currentElapsed;
            cycleElementLapIndex++;

            renderLaps();
            updateCycleElementLapUI();
            saveToStorage();
            refreshTAKT();
            markRecordGuard('element-lap-btn');
            confirmCaptureFeel(document.getElementById('element-lap-btn'), 'element');
        }

        function recordCycleTime() {
            let cycleTimeToSave = 0;

            if (isRunning) {
                cycleTimeToSave = Date.now() - startTime;
            } else if (elapsedTime > 0) {
                cycleTimeToSave = elapsedTime;
            } else if (laps.length > 0) {
                cycleTimeToSave = getElementCycleTotal();
            }

            if (cycleTimeToSave <= 0) return;

            let finalObsRecorded = false;
            if (workflowMode === 'cycles' && laps.length > 0 && cycleElementLapIndex < laps.length) {
                const currentElapsed = getMainTimerElapsed();
                const finalSplit = currentElapsed - cycleElementLapAnchor;
                if (finalSplit > 0) {
                    const lastLap = laps[cycleElementLapIndex];
                    if (!lastLap.observations) lastLap.observations = [];
                    lastLap.observations.push(finalSplit);
                    finalObsRecorded = true;
                }
            }

            cycleTimes.push(cycleTimeToSave);
            resetCycleElementLapPointer();

            const now = Date.now();
            if (isRunning) {
                startTime = now;
            } else {
                elapsedTime = 0;
                const spBtn = document.getElementById('start-pause-btn');
                const spText = document.getElementById('start-pause-text');
                if (spBtn) {
                    spBtn.classList.remove('bg-red-600', 'hover:bg-red-500');
                    spBtn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
                }
                if (spText) spText.textContent = 'START';
            }

            const display = document.getElementById('timer-display');
            const totalDisplay = document.getElementById('total-time');
            if (display) display.textContent = '00:00.00';
            if (totalDisplay) totalDisplay.textContent = '00:00.00';

            if (finalObsRecorded) {
                renderLaps();
            } else {
                renderCycleObservations();
                updateStats();
            }

            if (!triggerCaptureHaptic('cycle')) triggerCaptureClick();
        }

        function handleLapButton() {
            if (isReadOnlyMode()) return;

            if (workflowMode === 'elements') {
                if (!isRunning || elementsDefineFinalized) return;
                if (!recordGuardAllows('lap-btn')) return;
                const splitTime = getPendingElementsSplitMs();
                if (splitTime <= 0) return;
                pushElementsModeLapFromSplit(splitTime);
                renderLaps();
                markRecordGuard('lap-btn');
                confirmCaptureFeel(document.getElementById('lap-btn'), 'element');
            } else {
                recordCycleTime();
            }
            saveToStorage();
            refreshTAKT();
            updateFinalizeElementsUI();
        }

        function cycleReset() {
            if (isReadOnlyMode()) return;
            clearInterval(timerInterval);
            timerInterval = null;
            isRunning = false;
            elapsedTime = 0;
            startTime = 0;

            const display = document.getElementById('timer-display');
            if (display) display.textContent = '00:00.00';

            const btn = document.getElementById('start-pause-btn');
            const text = document.getElementById('start-pause-text');
            if (btn) {
                btn.classList.remove('bg-red-600', 'hover:bg-red-500');
                btn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
            }
            if (text) text.textContent = 'START';

            if (workflowMode === 'cycles') {
                resetCycleElementLapPointer();
            }
            if (workflowMode === 'elements') {
                elementsDefineFinalized = false;
                updateFinalizeElementsUI();
            }
        }

        // ==================== 10. STUDY FINALIZE & DELETE (with Audit) ====================
        function finalizeAndSaveStudy(submitForApproval = false) {
            if (isReadOnlyMode()) {
                showToast('Read-only — cannot save changes.', 'warn');
                return;
            }
            const existingForGate = captureStudyId ? studies.find(s => s.id === captureStudyId) : null;
            if (submitForApproval) {
                if (!can('submit', currentUser, existingForGate || undefined)) {
                    showToast(canDenialReason('submit', currentUser, existingForGate || undefined), 'warn');
                    return;
                }
            } else if (existingForGate) {
                if (!can('editStudy', currentUser, existingForGate) && !can('timeCapture', currentUser, existingForGate)) {
                    showToast(canDenialReason('editStudy', currentUser, existingForGate), 'warn');
                    return;
                }
            } else if (currentUser && !can('createStudy', currentUser)) {
                showToast(canDenialReason('createStudy', currentUser), 'warn');
                return;
            }
            const area = document.getElementById('area-select').value || 'Unspecified';
            const station = document.getElementById('station-input')?.value?.trim() || '';
            const name = document.getElementById('study-name').value.trim() || 'Untitled Study';
            const allowance = getAllowance();
            const wiCopy = JSON.parse(JSON.stringify(workInstructions));

            let totalTimeToSave = elapsedTime || (isRunning ? Date.now() - startTime : 0);
            if (workflowMode === 'cycles' && cycleTimes.length > 0) {
                totalTimeToSave = cycleTimes.reduce((sum, t) => sum + t, 0);
            }

            const { shift, shiftCustom } = getShiftFromUI();

            const refValidation = validateChildStudyRefs(captureChildStudyRefs, captureStudyId);
            if (!refValidation.ok) {
                showToast(refValidation.errors, 'warn');
                return;
            }
            const normalizedChildRefs = refValidation.normalized;

            if (submitForApproval && normalizedChildRefs.length > 0) {
                const childApproval = getCompositeChildApprovalStatus({
                    studyType: 'composite',
                    childStudyRefs: normalizedChildRefs
                });
                if (!childApproval.ok) {
                    showToast(formatCompositeApprovalBlockers(childApproval), 'warn');
                    return;
                }
            }

            const elementsWithStandards = laps.map(lap => {
                const st = calculateStats(lap.observations || []);
                return normalizeLapFields({
                    ...lap,
                    standardTime: st.count > 0 ? getStandardTime(st.avg, allowance) : null,
                    obsCount: st.count,
                    obsAvg: st.avg,
                    obsStd: st.std,
                    obsMin: st.count > 0 ? st.min : null,
                    obsMax: st.count > 0 ? st.max : null
                });
            });
            const vaBreakdown = computeStudyVaBreakdown(elementsWithStandards, allowance);

            const demand = parseFloat(document.getElementById('takt-demand')?.value) || 0;
            const shiftHrs = parseFloat(document.getElementById('takt-shift-hours')?.value) || 0;
            const breaksMin = parseFloat(document.getElementById('takt-breaks-min')?.value) || 0;
            const wactSec = getCurrentWACT();
            const taktSec = computeTaktSeconds(demand, shiftHrs, breaksMin);
            let headroomPct = null;
            if (wactSec > 0 && taktSec > 0) {
                headroomPct = Math.round((1 - wactSec / taktSec) * 100);
            }

            const studyPayload = {
                studyName: name,
                area,
                station,
                ...getCaptureMetaFields(),
                targetOutput: demand > 0 ? demand : null,
                shift,
                shiftCustom,
                lastModified: new Date().toISOString(),
                date: document.getElementById('study-date').value || new Date().toISOString().split('T')[0],
                totalTime: totalTimeToSave,
                allowancePct: allowance,
                laps: elementsWithStandards,
                cycleTimes: [...cycleTimes],
                periodicWorkItems: JSON.parse(JSON.stringify(periodicWorkItems)),
                workflowMode: workflowMode,
                workInstructions: wiCopy,
                ownerCell: area,
                childStudyRefs: normalizedChildRefs,
                studyType: normalizedChildRefs.length > 0 ? 'composite' : 'atomic',
                metrics: {
                    wactSec, taktSec, headroomPct, taktDemand: demand, taktShiftHours: shiftHrs, taktBreaksMin: breaksMin,
                    pctVa: vaBreakdown.pctVa,
                    vaMs: vaBreakdown.vaMs,
                    nnvaMs: vaBreakdown.nnvaMs,
                    wasteMs: vaBreakdown.wasteMs
                }
            };
            if (isIgnitionReadyMode()) {
                const scadaMapping = getScadaMappingFromUI();
                if (scadaMapping) studyPayload.scadaMapping = scadaMapping;
            }

            let savedStudyId = null;
            let demotedFromApproved = false;
            if (captureStudyId) {
                const idx = studies.findIndex(s => s.id === captureStudyId);
                if (idx >= 0) {
                    const prior = studies[idx];
                    const priorStatus = prior.status || 'draft';
                    // Unapproved ≠ released: material edit of an approved study drops approval
                    // unless this save is itself a re-submit for approval.
                    let nextStatus = priorStatus;
                    let nextSubmittedAt = prior.submittedAt;
                    let clearApprovalMeta = false;
                    if (submitForApproval) {
                        nextStatus = 'submitted';
                        nextSubmittedAt = new Date().toISOString();
                        clearApprovalMeta = true;
                    } else if (priorStatus === 'approved') {
                        nextStatus = 'draft';
                        nextSubmittedAt = null;
                        clearApprovalMeta = true;
                        demotedFromApproved = true;
                    } else {
                        nextStatus = priorStatus || 'draft';
                    }
                    studies[idx] = {
                        ...prior,
                        ...studyPayload,
                        status: nextStatus,
                        submittedAt: nextSubmittedAt,
                        history: prior.history || [],
                        ...(clearApprovalMeta ? {
                            approvedAt: null,
                            approvedBy: null,
                            lastRejectionReason: null,
                            rejectedAt: null,
                            rejectedBy: null
                        } : {})
                    };
                    if (isIgnitionReadyMode() && !studyPayload.scadaMapping) delete studies[idx].scadaMapping;
                    if (demotedFromApproved) {
                        appendStudyHistory(
                            studies[idx],
                            'returned_to_draft',
                            `Edited after approval by ${currentUser?.name || 'user'} — requires re-approval before release`
                        );
                    }
                    savedStudyId = captureStudyId;
                }
            } else {
                savedStudyId = Date.now();
                studies.unshift({
                    id: savedStudyId,
                    ...studyPayload,
                    status: submitForApproval ? 'submitted' : 'draft',
                    submittedAt: submitForApproval ? new Date().toISOString() : null,
                    createdBy: currentUser?.name || 'Unknown',
                    createdByRole: currentUser?.role || 'Unknown',
                    history: []
                });
            }
            if (submitForApproval && savedStudyId) {
                const study = studies.find(s => s.id === savedStudyId);
                if (study) {
                    appendStudyHistory(study, 'submitted', 'Submitted for WTL approval');
                    createApprovalNotification(study);
                }
            }
            saveToStorage();
            syncNotificationBadge();
            if (submitForApproval) {
                showToast('Study submitted for WTL approval!', 'success');
            } else if (demotedFromApproved) {
                showToast('Saved as draft — approved standard was edited and needs re-approval.', 'warn');
            } else {
                showToast('Study saved with standard times and history tracking!', 'success');
            }
            goToRoleHome();
        }

        function submitStudyForApproval() {
            finalizeAndSaveStudy(true);
        }

        function createApprovalNotification(study) {
            if (!study) return;
            notifications.unshift({
                id: generateNotificationId(),
                type: 'approval_request',
                studyId: study.id,
                area: study.area || study.ownerCell,
                forRole: 'WTL',
                message: `"${study.studyName || 'Study'}" submitted for approval by ${study.createdBy || currentUser?.name || 'TMO'}`,
                createdAt: new Date().toISOString(),
                read: false
            });
        }

        function canBulkApproveStudies(user) {
            // Role gate only; per-study scope still via can('approve') / canApproveStudy
            return !!user && (user.role === 'WTL' || user.role === 'CI' || user.role === 'ADMIN');
        }

        function getPendingBulkApprovalStudyIds() {
            if (!canBulkApproveStudies(currentUser)) return [];
            const seen = new Set();
            const ids = [];
            getNotificationsForUser(currentUser).forEach(n => {
                if (n.type !== 'approval_request' || !n.studyId || seen.has(n.studyId)) return;
                if (isNotificationReadForUser(n, currentUser)) return;
                const study = studies.find(s => s.id === n.studyId);
                if (!study || !canApproveStudy(currentUser, study)) return;
                seen.add(n.studyId);
                ids.push(n.studyId);
            });
            return ids;
        }

        function approveStudyCore(studyId, options = {}) {
            const { quiet = false } = options;
            const study = studies.find(s => s.id === studyId);
            if (!study) return { ok: false, reason: 'missing' };
            const childApproval = getCompositeChildApprovalStatus(study);
            if (!childApproval.ok) {
                if (!quiet) showToast(formatCompositeApprovalBlockers(childApproval), 'warn');
                return { ok: false, reason: 'composite', study };
            }
            if (!can('approve', currentUser, study)) {
                if (!quiet) showToast(canDenialReason('approve', currentUser, study), 'warn');
                return { ok: false, reason: 'permission', study };
            }
            study.status = 'approved';
            study.approvedAt = new Date().toISOString();
            study.approvedBy = currentUser?.name || 'Unknown';
            appendStudyHistory(study, 'approved', `Approved by ${currentUser?.name || 'WTL'}`);
            markStudyNotificationsReadForUser(studyId, ['approval_request', 'approval_nudge', 'wtl_stale_submitted'], currentUser);
            notifications.unshift({
                id: generateNotificationId(),
                type: 'study_approved',
                studyId: study.id,
                area: study.area || study.ownerCell,
                forRole: 'TMO',
                forCell: study.ownerCell || study.area,
                message: `"${study.studyName || 'Study'}" approved by ${currentUser?.name || 'WTL'}`,
                createdAt: new Date().toISOString(),
                read: false
            });
            return { ok: true, study };
        }

        /**
         * PlantForge P3: export rate for OpsMap staffing.
         * R = 3600 / WACT_sec (units per op per hour). Does not change timer math.
         */
        function buildStdworkSnapshotFact(study) {
            if (!study) return null;
            const wactMs = typeof getStudyWACT === 'function' ? getStudyWACT(study) : 0;
            let wactSec = 0;
            if (study.metrics && Number(study.metrics.wactSec) > 0) {
                wactSec = Number(study.metrics.wactSec);
            } else if (wactMs > 0) {
                wactSec = Math.round(wactMs / 1000);
            }
            const unitsPerOpPerHour = wactSec > 0 ? 3600 / wactSec : 0;
            const cellLabel = study.area || study.ownerCell || '';
            const stationLabel = study.station || '';
            return {
                schema: 'PlantFact.v1',
                factId: `stdwork-${study.id}-${Date.now().toString(36)}`,
                factType: 'stdwork.snapshot',
                plantId: 'plant-local',
                hierarchy: {
                    areaId: cellLabel || null,
                    cellId: cellLabel || null,
                    stationId: stationLabel || null
                },
                labels: {
                    cell: cellLabel || null,
                    station: stationLabel || null
                },
                producedBy: 'timetrack',
                producedAt: new Date().toISOString(),
                workspaceId: sessionContext.workspaceId || null,
                payload: {
                    studyId: study.id,
                    studyName: study.studyName || 'Untitled',
                    status: 'approved',
                    unitsPerOpPerHour: unitsPerOpPerHour > 0
                        ? Math.round(unitsPerOpPerHour * 1000) / 1000
                        : 0,
                    rateUnit: 'units/op/hour',
                    standardTimeSecPerUnit: wactSec > 0 ? wactSec : null,
                    wactMs: wactMs > 0 ? wactMs : null,
                    orTarget: 1.0,
                    crewSizeAssumed: 1,
                    methodNotes: null,
                    approvedBy: study.approvedBy || null,
                    approvedAt: study.approvedAt || null,
                    workspaceId: sessionContext.workspaceId || null
                },
                links: {
                    openInApp: null
                }
            };
        }

        function emitStdworkSnapshot(study, options = {}) {
            const { quiet = false } = options;
            const fact = buildStdworkSnapshotFact(study);
            if (!fact) return null;
            const R = fact.payload.unitsPerOpPerHour;
            if (!(R > 0)) {
                if (!quiet) {
                    showToast('Approved — no WACT rate to export for OpsHub staffing yet', 'info');
                }
                return null;
            }

            // Persist on this origin (TimeTrack file:// or hosted)
            try {
                let bag = { schema: 'StdworkBag.v1', snapshots: [] };
                const raw = localStorage.getItem(PLANTFORGE_STDWORK_FACTS_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && Array.isArray(parsed.snapshots)) bag = parsed;
                }
                const cellKey = String(fact.labels.cell || '').toUpperCase();
                const stKey = String(fact.labels.station || '').toLowerCase();
                bag.snapshots = (bag.snapshots || []).filter((s) => {
                    const c = String(s.labels?.cell || '').toUpperCase();
                    const st = String(s.labels?.station || '').toLowerCase();
                    return !(c === cellKey && st === stKey);
                });
                bag.snapshots.push(fact);
                bag.updatedAt = new Date().toISOString();
                localStorage.setItem(PLANTFORGE_STDWORK_FACTS_KEY, JSON.stringify(bag));
            } catch (_) { /* quota / private mode */ }

            // Bridge to OpsHub when opened from hub (needs window.opener — no noopener)
            try {
                if (window.opener && !window.opener.closed) {
                    window.opener.postMessage(
                        {
                            source: 'timetrack',
                            type: 'plantforge.fact',
                            factType: 'stdwork.snapshot',
                            fact
                        },
                        '*'
                    );
                }
            } catch (_) { /* cross-origin policy */ }

            if (!quiet) {
                const cell = fact.labels.cell || 'cell';
                const st = fact.labels.station || 'station';
                showToast(
                    `OpsHub rate: ${R.toFixed(1)} u/op/h · ${cell} · ${st}`,
                    'success'
                );
            }
            return fact;
        }

        function finalizeStudyApprovalUi(studyId) {
            saveToStorage();
            renderNotificationsPanel();
            renderStudiesList();
            syncNotificationBadge();
            if (captureStudyId === studyId) {
                const study = studies.find(s => s.id === studyId);
                if (study) updateWtlReviewActions(study);
            }
        }

        function approveStudy(studyId) {
            const result = approveStudyCore(studyId);
            if (!result.ok) return;
            finalizeStudyApprovalUi(studyId);
            showToast('Study approved.', 'success');
            emitStdworkSnapshot(result.study);
            maybeAutoDownloadScadaHandoff(result.study);
        }

        function bulkApprovePendingStudies() {
            if (!canBulkApproveStudies(currentUser)) return;
            const ids = getPendingBulkApprovalStudyIds();
            if (!ids.length) {
                showToast('No pending approvals to approve', 'info');
                return;
            }
            const previewNames = ids.map(id => studies.find(s => s.id === id)?.studyName || 'Untitled');
            const preview = previewNames.slice(0, 5).map(n => `• ${n}`).join('\n')
                + (ids.length > 5 ? `\n… +${ids.length - 5} more` : '');
            if (!confirm(`Approve ${ids.length} pending stud${ids.length === 1 ? 'y' : 'ies'}?\n\n${preview}`)) return;

            let approved = 0;
            const skipped = [];
            ids.forEach(id => {
                const result = approveStudyCore(id, { quiet: true });
                if (result.ok) approved++;
                else skipped.push(result.study?.studyName || 'Untitled');
            });

            if (approved > 0) {
                ids.forEach(id => {
                    const study = studies.find(s => s.id === id);
                    if (study && getStudyStatus(study) === 'approved') {
                        emitStdworkSnapshot(study, { quiet: true });
                    }
                });
                saveToStorage();
                renderNotificationsPanel();
                renderStudiesList();
                syncNotificationBadge();
                if (captureStudyId && ids.includes(captureStudyId)) {
                    const study = studies.find(s => s.id === captureStudyId);
                    if (study) updateWtlReviewActions(study);
                }
            }

            if (approved === 0) {
                showToast('No studies were approved — check composite child requirements.', 'info');
                return;
            }
            let msg = `Approved ${approved} stud${approved === 1 ? 'y' : 'ies'}.`;
            if (skipped.length) {
                msg += ` Skipped ${skipped.length}: ${skipped.slice(0, 3).join(', ')}${skipped.length > 3 ? '…' : ''}`;
            }
            showToast(msg, skipped.length ? 'info' : 'success');
        }

        function openRejectStudyModal(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            if (!can('reject', currentUser, study)) {
                showToast(canDenialReason('reject', currentUser, study), 'warn');
                return;
            }
            pendingRejectStudyId = studyId;
            const modal = document.getElementById('reject-reason-modal');
            const input = document.getElementById('reject-reason-input');
            if (!modal || !input) return;
            input.value = '';
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            input.focus();
        }

        function confirmRejectWithReason() {
            const reasonInput = document.getElementById('reject-reason-input');
            const reason = reasonInput?.value.trim() || '';
            if (!reason) {
                showToast('Please provide a reason for rejection.', 'warn');
                return;
            }
            rejectStudy(pendingRejectStudyId, reason);
            closeRejectReasonModal();
        }

        function closeRejectReasonModal() {
            const modal = document.getElementById('reject-reason-modal');
            if (modal) {
                modal.classList.remove('flex');
                modal.classList.add('hidden');
            }
            pendingRejectStudyId = null;
        }

        function rejectStudy(studyId, reason) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            if (!can('reject', currentUser, study)) {
                showToast(canDenialReason('reject', currentUser, study), 'warn');
                return;
            }
            const trimmedReason = (reason || '').trim();
            if (!trimmedReason) {
                showToast('Please provide a reason for rejection.', 'warn');
                return;
            }

            study.status = 'draft';
            study.submittedAt = null;
            study.rejectedAt = new Date().toISOString();
            study.rejectedBy = currentUser?.name || 'Unknown';
            study.lastRejectionReason = trimmedReason;
            appendStudyHistory(study, 'rejected', `Rejected by ${currentUser?.name || 'WTL'}: ${trimmedReason}`);

            markStudyNotificationsReadForUser(studyId, ['approval_request', 'approval_nudge', 'wtl_stale_submitted'], currentUser);
            notifications.unshift({
                id: generateNotificationId(),
                type: 'study_rejected',
                studyId: study.id,
                area: study.area || study.ownerCell,
                forRole: 'TMO',
                forCell: study.ownerCell || study.area,
                message: `"${study.studyName || 'Study'}" rejected by ${currentUser?.name || 'WTL'}: ${trimmedReason}`,
                createdAt: new Date().toISOString(),
                read: false
            });

            saveToStorage();
            renderNotificationsPanel();
            renderStudiesList();
            syncNotificationBadge();
            if (captureStudyId === studyId) updateWtlReviewActions(study);
            showToast('Study rejected and returned to the TMO for revision.', 'info');
        }

        function deleteStudy(studyId) {
            if (!currentUser) return;

            const study = studies.find(s => s.id === studyId);
            if (!study) return;

            if (!can('deleteStudy', currentUser, study)) {
                showToast(canDenialReason('deleteStudy', currentUser, study), 'warn');
                return;
            }

            const parents = getStudiesReferencing(studyId);
            if (parents.length) {
                const names = parents.map(p => p.studyName || 'Untitled').join(', ');
                if (!confirm(`This study is linked in: ${names}.\nDeleting will break those links. Continue?`)) return;
            }

            pendingDeleteStudyId = studyId;

            if (currentUser.role === 'TMO' || currentUser.role === 'FACILITATOR') {
                // Capture roles must provide reason
                const modal = document.getElementById('delete-reason-modal');
                modal.classList.remove('hidden');
                modal.classList.add('flex');
                document.getElementById('delete-reason-input').value = '';
                document.getElementById('delete-reason-input').focus();
            } else {
                if (confirm('Move this study to the Admin Audit Log for recovery?')) {
                    performSoftDelete(studyId, `Deleted by ${getRoleLabel(currentUser.role)} (no reason provided)`);
                }
            }
        }

        function confirmDeleteWithReason() {
            const reasonInput = document.getElementById('delete-reason-input');
            const reason = reasonInput.value.trim();
            if (!reason) {
                showToast('Please provide a reason for deletion.', 'warn');
                return;
            }
            performSoftDelete(pendingDeleteStudyId, reason);
            closeDeleteReasonModal();
        }

        function performSoftDelete(studyId, reason) {
            const idx = studies.findIndex(s => s.id === studyId);
            if (idx === -1) return;

            const study = studies[idx];
            const deletedEntry = {
                ...study,
                deletedBy: currentUser.name,
                deletedByRole: currentUser.role,
                deletedAt: new Date().toISOString(),
                deleteReason: reason
            };

            deletedStudies.unshift(deletedEntry);
            studies.splice(idx, 1);
            saveToStorage();
            renderStudiesList();
            showToast('Study moved to Admin Audit Log. It can be recovered by an Administrator.', 'info');
        }

        function closeDeleteReasonModal() {
            const modal = document.getElementById('delete-reason-modal');
            modal.classList.remove('flex');
            modal.classList.add('hidden');
            pendingDeleteStudyId = null;
        }

        function showAuditLog() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;

            const modal = document.getElementById('audit-log-modal');
            const content = document.getElementById('audit-log-content');
            content.innerHTML = '';

            if (deletedStudies.length === 0) {
                content.innerHTML = `<div class="text-zinc-500 py-8 text-center">No deleted studies in the audit log.</div>`;
            } else {
                deletedStudies.forEach((entry, index) => {
                    const div = document.createElement('div');
                    div.className = 'bg-zinc-950 border border-zinc-700 rounded-2xl p-4 mb-3';
                    const safeName = escapeHtml(entry.studyName || 'Untitled');
                    const safeArea = escapeHtml(entry.area || '');
                    const safeDeletedBy = escapeHtml(entry.deletedBy || '');
                    const safeRole = escapeHtml(entry.deletedByRole || '');
                    const safeReason = escapeHtml(entry.deleteReason || '');
                    const safeDeletedAt = escapeHtml(new Date(entry.deletedAt).toLocaleString());
                    div.innerHTML = `
                        <div class="flex justify-between items-start">
                            <div>
                                <div class="font-semibold">${safeName} <span class="text-xs text-zinc-500">(${safeArea})</span></div>
                                <div class="text-xs text-zinc-400 mt-0.5">Deleted by ${safeDeletedBy} (${safeRole}) on ${safeDeletedAt}</div>
                                <div class="text-xs text-amber-400 mt-1">Reason: ${safeReason}</div>
                            </div>
                            <div class="flex gap-2">
                                <button onclick="recoverStudy(${index}); event.stopImmediatePropagation()" class="px-4 py-2 text-xs bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white min-h-[44px]">Recover</button>
                                <button onclick="permanentDeleteFromAudit(${index}); event.stopImmediatePropagation()" class="px-4 py-2 text-xs bg-red-600 hover:bg-red-500 rounded-xl text-white min-h-[44px]">Delete Forever</button>
                            </div>
                        </div>
                    `;
                    content.appendChild(div);
                });
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function recoverStudy(deletedIndex) {
            if (!confirm('Recover this study back to active studies?')) return;

            const entry = deletedStudies[deletedIndex];
            const { deletedBy, deletedByRole, deletedAt, deleteReason, ...restored } = entry;
            studies.unshift(restored);
            deletedStudies.splice(deletedIndex, 1);
            saveToStorage();
            closeAuditLogModal();
            renderStudiesList();
            showToast('Study recovered successfully.', 'success');
        }

        function permanentDeleteFromAudit(deletedIndex) {
            if (!confirm('Permanently delete this record? This cannot be undone.')) return;
            deletedStudies.splice(deletedIndex, 1);
            saveToStorage();
            showAuditLog();
        }

        function closeAuditLogModal() {
            const modal = document.getElementById('audit-log-modal');
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        // ==================== 10b. NOTIFICATIONS ====================
        function getNotificationsForUser(user) {
            if (!user) return [];
            return notifications.filter(n => {
                if (isNotificationDismissedForUser(n, user)) return false;
                if (!notificationMatchesUserPrefs(n, user)) return false;
                if (user.role === 'ADMIN' || user.role === 'CI') return true;
                if (n.forRole === 'WTL' && user.role === 'WTL') return userHasAreaAccess(user, n.area);
                if (n.forRole === 'TMO' && (user.role === 'TMO' || user.role === 'FACILITATOR')) {
                    return !n.forCell || areasMatch(n.forCell, user.assignedCell);
                }
                return false;
            }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }

        function applyNotificationFilter(items) {
            if (notificationFilter === 'unread') return items.filter(n => !isNotificationReadForUser(n, currentUser));
            if (notificationFilter === 'approvals') return items.filter(n => n.type === 'approval_request' || n.type === 'study_approved' || n.type === 'study_rejected');
            if (notificationFilter === 'reminders') return items.filter(n => n.type === 'draft_reminder');
            if (notificationFilter === 'alerts') {
                return items.filter(n => n.type === 'wtl_alert' || n.type === 'wtl_stale_submitted' || n.type === 'approval_nudge');
            }
            return items;
        }

        function getVisibleNotifications() {
            return applyNotificationFilter(getNotificationsForUser(currentUser));
        }

        function syncNotificationBadge() {
            const badge = document.getElementById('notification-count');
            if (!badge || !currentUser) return;
            const unread = getNotificationsForUser(currentUser).filter(n => !isNotificationReadForUser(n, currentUser)).length;
            badge.textContent = unread > 99 ? '99+' : (unread > 0 ? String(unread) : '');
            badge.classList.toggle('hidden', unread === 0);
        }

        function syncNotificationFilterChips() {
            const chips = {
                all: document.getElementById('notif-filter-all'),
                unread: document.getElementById('notif-filter-unread'),
                approvals: document.getElementById('notif-filter-approvals'),
                reminders: document.getElementById('notif-filter-reminders'),
                alerts: document.getElementById('notif-filter-alerts')
            };
            Object.entries(chips).forEach(([key, el]) => {
                if (!el) return;
                const active = notificationFilter === key;
                el.classList.toggle('bg-amber-500', active);
                el.classList.toggle('text-zinc-950', active);
                el.classList.toggle('bg-zinc-800', !active);
                el.classList.toggle('text-zinc-300', !active);
                el.classList.toggle('hover:bg-zinc-700', !active);
                el.setAttribute('aria-selected', active ? 'true' : 'false');
            });
        }

        function updateNotificationsPanelSummary() {
            const summary = document.getElementById('notifications-panel-summary');
            if (!summary || !currentUser) return;
            const all = getNotificationsForUser(currentUser);
            const unread = all.filter(n => !isNotificationReadForUser(n, currentUser)).length;
            const pendingApprovals = all.filter(n => n.type === 'approval_request' && !isNotificationReadForUser(n, currentUser)).length;
            let text = unread > 0 ? `${unread} unread` : 'All caught up';
            if (currentUser.role === 'WTL' && pendingApprovals > 0) {
                text += ` • ${pendingApprovals} pending approval${pendingApprovals === 1 ? '' : 's'}`;
            }
            summary.textContent = text;
        }

        function setNotificationFilter(filter) {
            notificationFilter = filter;
            syncNotificationFilterChips();
            renderNotificationsPanel();
        }

        function openNotificationsModal() {
            openNotificationsView();
        }

        function openNotificationsView() {
            syncNotificationPrefsUI();
            switchView('notifications');
        }

        function renderNotificationsPanel() {
            syncNotificationFilterChips();
            updateNotificationsPanelSummary();
            const markAllBtn = document.getElementById('notifications-mark-all-btn');
            const dismissReadBtn = document.getElementById('notifications-dismiss-read-btn');
            const items = getVisibleNotifications();
            const userNotifs = getNotificationsForUser(currentUser);
            if (markAllBtn) {
                const hasUnread = userNotifs.some(n => !isNotificationReadForUser(n, currentUser));
                markAllBtn.classList.toggle('hidden', !hasUnread);
            }
            if (dismissReadBtn) {
                const hasRead = userNotifs.some(n =>
                    isNotificationReadForUser(n, currentUser) && !isNotificationDismissedForUser(n, currentUser)
                );
                dismissReadBtn.classList.toggle('hidden', !hasRead);
            }
            const bulkApproveBtn = document.getElementById('notifications-bulk-approve-btn');
            const bulkApproveCount = document.getElementById('notifications-bulk-approve-count');
            const pendingBulkIds = getPendingBulkApprovalStudyIds();
            if (bulkApproveBtn) {
                bulkApproveBtn.classList.toggle('hidden', !canBulkApproveStudies(currentUser) || pendingBulkIds.length === 0);
            }
            if (bulkApproveCount) {
                bulkApproveCount.textContent = pendingBulkIds.length > 0 ? String(pendingBulkIds.length) : '';
            }
            renderNotificationsToContainer('notifications-panel-list', items);
        }

        function renderNotificationsToContainer(containerId, items) {
            const container = document.getElementById(containerId);
            if (!container) return;
            if (!items.length) {
                const emptyMsg = notificationFilter === 'all'
                    ? 'No notifications yet.'
                    : 'No notifications match this filter.';
                container.innerHTML = `<div class="text-zinc-500 text-sm py-8 text-center">${emptyMsg}</div>`;
                return;
            }
            container.innerHTML = '';
            items.forEach(n => {
                const card = document.createElement('div');
                const isRead = isNotificationReadForUser(n, currentUser);
                card.className = `border rounded-2xl p-4 mb-3 min-h-[52px] ${isRead ? 'bg-zinc-950 border-zinc-800 opacity-80' : 'bg-zinc-900 border-amber-500/40'}`;
                const time = n.createdAt ? new Date(n.createdAt).toLocaleString() : '';
                const typeLabel = getNotificationTypeLabel(n.type);
                const study = n.studyId ? studies.find(s => s.id === n.studyId) : null;
                const wtlActionButtons = (n.type === 'approval_request' && study)
                    ? renderWtlApprovalButtons(n.studyId, true)
                    : '';
                const safeTime = escapeHtml(time);
                const safeArea = n.area ? escapeHtml(n.area) : '';
                const safeMessage = escapeHtml(n.message || 'Notification');
                card.innerHTML = `
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <button type="button" onclick="handleNotificationClick(${n.id})" class="flex-1 text-left min-h-[44px]">
                            <div class="text-xs text-zinc-500 mb-1 flex flex-wrap gap-x-2 items-center">
                                <span class="text-amber-500/90 tracking-wider">${typeLabel}</span>
                                <span>${safeTime}${safeArea ? ' • ' + safeArea : ''}</span>
                            </div>
                            <div class="text-sm ${isRead ? 'text-zinc-300' : 'text-white font-medium'}">${safeMessage}</div>
                        </button>
                        <div class="flex flex-col gap-2 shrink-0 w-full sm:w-auto items-end">
                            <div class="flex flex-wrap gap-2 justify-end">${wtlActionButtons}</div>
                            <button type="button" onclick="dismissNotification(${n.id}); event.stopImmediatePropagation();" class="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 rounded-xl text-xs min-h-[44px] min-w-[44px]" title="Dismiss for your account" aria-label="Dismiss notification"><i class="fa-solid fa-xmark mr-1" aria-hidden="true"></i>Dismiss</button>
                        </div>
                    </div>`;
                container.appendChild(card);
            });
        }

        function markAllNotificationsRead() {
            if (!currentUser) return;
            let changed = false;
            getNotificationsForUser(currentUser).forEach(n => {
                if (!isNotificationReadForUser(n, currentUser)) {
                    setNotificationReadForUser(n, currentUser, true);
                    changed = true;
                }
            });
            if (!changed) return;
            saveToStorage();
            syncNotificationBadge();
            renderNotificationsPanel();
        }

        function dismissNotification(notificationId) {
            if (!currentUser) return;
            const n = notifications.find(x => x.id === notificationId);
            if (!n) return;
            dismissNotificationForUser(n, currentUser);
            saveToStorage();
            syncNotificationBadge();
            renderNotificationsPanel();
        }

        function dismissAllReadNotifications() {
            if (!currentUser) return;
            let changed = false;
            getNotificationsForUser(currentUser).forEach(n => {
                if (isNotificationReadForUser(n, currentUser) && !isNotificationDismissedForUser(n, currentUser)) {
                    dismissNotificationForUser(n, currentUser);
                    changed = true;
                }
            });
            if (!changed) {
                showToast('No read notifications to dismiss', 'info');
                return;
            }
            saveToStorage();
            syncNotificationBadge();
            renderNotificationsPanel();
            showToast('Dismissed read notifications');
        }

        function toggleNotificationPrefsPanel() {
            notificationPrefsPanelOpen = !notificationPrefsPanelOpen;
            const body = document.getElementById('notifications-prefs-body');
            const toggleBtn = document.getElementById('notifications-prefs-toggle-btn');
            if (body) body.classList.toggle('hidden', !notificationPrefsPanelOpen);
            if (toggleBtn) toggleBtn.setAttribute('aria-expanded', notificationPrefsPanelOpen ? 'true' : 'false');
            if (notificationPrefsPanelOpen) syncNotificationPrefsUI();
        }

        function syncNotificationPrefsUI() {
            if (!currentUser) return;
            const prefs = getNotificationPrefsForUser(currentUser);
            const approvals = document.getElementById('notif-pref-approvals');
            const reminders = document.getElementById('notif-pref-reminders');
            const alerts = document.getElementById('notif-pref-alerts');
            const dismissOnOpen = document.getElementById('notif-pref-dismiss-on-open');
            const remindersWrap = document.getElementById('notif-pref-reminders-wrap');
            if (approvals) approvals.checked = prefs.approvals !== false;
            if (reminders) reminders.checked = prefs.reminders !== false;
            if (alerts) alerts.checked = prefs.alerts !== false;
            if (dismissOnOpen) dismissOnOpen.checked = !!prefs.dismissOnOpen;
            if (remindersWrap) remindersWrap.classList.toggle('hidden', currentUser.role !== 'TMO' && currentUser.role !== 'ADMIN');
        }

        function saveNotificationPrefsFromPanel() {
            if (!currentUser) return;
            const key = getNotificationUserKey(currentUser);
            const prefs = getNotificationPrefsForUser(currentUser);
            prefs.approvals = !!document.getElementById('notif-pref-approvals')?.checked;
            prefs.reminders = !!document.getElementById('notif-pref-reminders')?.checked;
            prefs.alerts = !!document.getElementById('notif-pref-alerts')?.checked;
            prefs.dismissOnOpen = !!document.getElementById('notif-pref-dismiss-on-open')?.checked;
            notificationPrefsByUser[key] = prefs;
            saveNotificationPrefs();
            syncNotificationBadge();
            renderNotificationsPanel();
            showToast('Notification preferences saved');
        }

        function maybeCreateWtlStaleSubmittedAlerts() {
            if (!currentUser || currentUser.role !== 'WTL') return;
            const days = notificationSettings.wtlStaleSubmittedDays;
            const cutoff = Date.now() - days * 86400000;
            let added = false;
            studies.forEach(study => {
                if (getStudyStatus(study) !== 'submitted') return;
                if (!canApproveStudy(currentUser, study)) return;
                const submitted = study.submittedAt || study.lastModified || study.date;
                if (!submitted) return;
                const ts = new Date(submitted).getTime();
                if (Number.isNaN(ts) || ts > cutoff) return;
                const exists = notifications.some(n =>
                    n.type === 'wtl_stale_submitted' && n.studyId === study.id && n.forRole === 'WTL'
                );
                if (exists) return;
                notifications.unshift({
                    id: generateNotificationId(),
                    type: 'wtl_stale_submitted',
                    studyId: study.id,
                    area: study.area || study.ownerCell,
                    forRole: 'WTL',
                    message: `Submitted study "${study.studyName || 'Untitled'}" has waited ${days}+ days for your approval.`,
                    createdAt: new Date().toISOString(),
                    read: false
                });
                added = true;
            });
            if (added) {
                saveToStorage();
                syncNotificationBadge();
            }
        }

        function maybeCreateWtlApprovalNudges() {
            if (!currentUser || currentUser.role !== 'WTL') return;
            const days = notificationSettings.wtlApprovalNudgeDays;
            const cutoff = Date.now() - days * 86400000;
            let added = false;
            getNotificationsForUser(currentUser).forEach(n => {
                if (n.type !== 'approval_request' || isNotificationReadForUser(n, currentUser)) return;
                const ts = n.createdAt ? new Date(n.createdAt).getTime() : 0;
                if (Number.isNaN(ts) || ts > cutoff) return;
                const exists = notifications.some(x =>
                    x.type === 'approval_nudge' && x.studyId === n.studyId && x.forRole === 'WTL' && !x.read
                );
                if (exists) return;
                notifications.unshift({
                    id: generateNotificationId(),
                    type: 'approval_nudge',
                    studyId: n.studyId,
                    area: n.area,
                    forRole: 'WTL',
                    message: `Reminder: approval request unread for ${days}+ days — "${n.message || 'Study pending'}"`,
                    createdAt: new Date().toISOString(),
                    read: false
                });
                added = true;
            });
            if (added) {
                saveToStorage();
                syncNotificationBadge();
            }
        }

        function openWtlAlertModal() {
            if (!currentUser || currentUser.role !== 'WTL') return;
            const modal = document.getElementById('wtl-alert-modal');
            const areaSel = document.getElementById('wtl-alert-area');
            const msg = document.getElementById('wtl-alert-message');
            if (!modal || !areaSel) return;
            areaSel.innerHTML = '';
            (currentUser.assignedCells || []).forEach(area => {
                const opt = document.createElement('option');
                opt.value = area;
                opt.textContent = area;
                areaSel.appendChild(opt);
            });
            if (msg) msg.value = '';
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            if (msg) msg.focus();
        }

        function closeWtlAlertModal() {
            const modal = document.getElementById('wtl-alert-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function sendWtlManualAlert() {
            if (!currentUser || currentUser.role !== 'WTL') return;
            const area = document.getElementById('wtl-alert-area')?.value;
            const message = (document.getElementById('wtl-alert-message')?.value || '').trim();
            if (!area || !userHasAreaAccess(currentUser, area)) {
                showToast('Select a valid area.', 'warn');
                return;
            }
            if (!message) {
                showToast('Enter a message for your TMOs.', 'warn');
                return;
            }
            const tmoCount = users.filter(u =>
                u.role === 'TMO' && areasMatch(u.assignedCell, area)
            ).length;
            if (!tmoCount) {
                showToast(`No TMOs are assigned to ${area}. Add assignments in Workspace Setup first.`, 'warn');
                return;
            }
            notifications.unshift({
                id: generateNotificationId(),
                type: 'wtl_alert',
                area,
                forRole: 'TMO',
                forCell: area,
                message: `${currentUser.name}: ${message}`,
                createdAt: new Date().toISOString(),
                read: false,
                fromWtl: currentUser.name
            });
            saveToStorage();
            syncNotificationBadge();
            closeWtlAlertModal();
            showToast(`Alert sent to TMOs in ${area}`);
        }

        function maybeCreateDraftReminders() {
            if (!currentUser || (currentUser.role !== 'TMO' && currentUser.role !== 'FACILITATOR') || !currentUser.assignedCell) return;
            const days = notificationSettings.draftReminderDays;
            const cutoff = Date.now() - days * 86400000;
            let added = false;
            studies.forEach(study => {
                if (getStudyStatus(study) !== 'draft') return;
                if ((study.ownerCell || study.area) !== currentUser.assignedCell) return;
                const modified = study.lastModified || study.date;
                if (!modified) return;
                const ts = new Date(modified).getTime();
                if (Number.isNaN(ts) || ts > cutoff) return;
                const exists = notifications.some(n =>
                    n.type === 'draft_reminder' && n.studyId === study.id && n.forCell === currentUser.assignedCell
                );
                if (exists) return;
                notifications.unshift({
                    id: generateNotificationId(),
                    type: 'draft_reminder',
                    studyId: study.id,
                    area: study.area || study.ownerCell,
                    forRole: 'TMO',
                    forCell: currentUser.assignedCell,
                    message: `Draft "${study.studyName || 'Untitled'}" is ${days}+ days old — finish timing or submit for WTL approval.`,
                    createdAt: new Date().toISOString(),
                    read: false
                });
                added = true;
            });
            if (added) {
                saveToStorage();
                syncNotificationBadge();
            }
        }

        function handleNotificationClick(notificationId) {
            const n = notifications.find(x => x.id === notificationId);
            if (!n || !currentUser) return;
            setNotificationReadForUser(n, currentUser, true);
            const prefs = getNotificationPrefsForUser(currentUser);
            if (prefs.dismissOnOpen) dismissNotificationForUser(n, currentUser);
            saveToStorage();
            syncNotificationBadge();
            renderNotificationsPanel();
            if (n.studyId) {
                loadStudyIntoCapture(n.studyId, false);
            }
        }

        // ==================== 11. STUDIES LIST ====================
        function populateStudiesAreaFilter() {
            const sel = document.getElementById('studies-area-filter');
            if (!sel) return;
            const prefer = sel.value || sessionContext.areaId || '';
            sel.innerHTML = '<option value="">All Areas</option>';
            areas.forEach(a => {
                const opt = document.createElement('option');
                opt.value = a;
                opt.textContent = a;
                sel.appendChild(opt);
            });
            if (prefer && areas.includes(prefer)) sel.value = prefer;
        }

        function getFilteredStudiesForList() {
            let filtered = studies;
            // When browsing from an area hub, prefer that area (guest-safe)
            const areaFilter = document.getElementById('studies-area-filter');
            const areaVal = areaFilter ? areaFilter.value : '';
            if (areaVal) {
                filtered = filtered.filter(s => studyMatchesArea(s, areaVal));
            }
            // No area filter: list every study on device. Edit/delete still gated by can().

            const searchInput = document.getElementById('studies-search');
            const term = searchInput ? searchInput.value.toLowerCase().trim() : '';
            if (term) {
                filtered = filtered.filter(s =>
                    (s.studyName || '').toLowerCase().includes(term) ||
                    (s.area || '').toLowerCase().includes(term) ||
                    (s.childStudyRefs || []).some(r => {
                        const child = resolveChildStudy(r.studyId);
                        return child && (child.studyName || '').toLowerCase().includes(term);
                    })
                );
            }
            return filtered;
        }

        function renderStudiesList() {
            const container = document.getElementById('studies-list');
            if (!container) return;
            container.innerHTML = '';

            populateStudiesAreaFilter();

            const lineReportBtn = document.getElementById('studies-line-report-btn');
            if (lineReportBtn) {
                // Full multi-area line report stays Admin for now; can('viewDiagnostics') opens path later for CI/WTL
                const showLineReport = can('manageLayout', currentUser); // Admin-only plant tool
                lineReportBtn.classList.toggle('hidden', !showLineReport);
                if (showLineReport) lineReportBtn.classList.add('flex');
            }

            const filtered = getFilteredStudiesForList();

            if (filtered.length === 0) {
                container.innerHTML = `<div class="text-zinc-500 text-center py-8">No studies match your filters.</div>`;
                return;
            }

            filtered.forEach((study, idx) => {
                const canEdit = can('editStudy', currentUser, study);
                const canDelete = can('deleteStudy', currentUser, study);
                const canApprove = can('approve', currentUser, study);
                const canExportReleased = can('exportReleased', currentUser, study);

                const div = document.createElement('div');
                div.className = `studies-card bg-zinc-900 border ${canEdit ? 'border-zinc-700 hover:border-amber-500/50' : 'border-zinc-800'} rounded-3xl p-5 mb-3 transition-colors`;

                const modeLabel = study.workflowMode === 'cycles'
                    ? `<span class="text-xs px-2 py-0.5 rounded bg-emerald-900 text-emerald-300">CYCLES</span>`
                    : `<span class="text-xs px-2 py-0.5 rounded bg-amber-900 text-amber-300">ELEMENTS</span>`;
                const compositeBadge = getStudyType(study) === 'composite' ? getCompositeBadge(study) : '';
                const brokenCount = getBrokenChildRefs(study).length;
                const brokenNote = brokenCount > 0 ? ` • <span class="text-red-400">⚠ ${brokenCount} broken link${brokenCount === 1 ? '' : 's'}</span>` : '';
                const childApproval = getCompositeChildApprovalStatus(study);
                const childApprovalNote = (!childApproval.ok && getStudyStatus(study) === 'submitted')
                    ? ' • <span class="text-amber-400">awaiting child approvals</span>' : '';
                const statusBadge = getStudyStatusBadge(study);
                const rejectionNote = (getStudyStatus(study) === 'draft' && study.lastRejectionReason)
                    ? ` • <span class="text-red-400">rejected: ${escapeHtml(study.lastRejectionReason)}</span>`
                    : '';
                const approveBtn = canApprove ? renderWtlApprovalButtons(study.id, false) : '';

                const safeName = escapeHtml(study.studyName || 'Untitled');
                const safeArea = escapeHtml(study.area || '');
                const safeStation = study.station ? escapeHtml(study.station) : '';
                const safeCreatedBy = escapeHtml(study.createdBy || '');
                const safeDate = escapeHtml(study.date || '');
                const historyCount = getStudyHistoryEntries(study).length;
                div.innerHTML = `
                    <div class="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-start">
                        <div class="flex-1 min-w-0">
                            <div class="font-semibold flex items-center gap-x-2 flex-wrap">${safeName} ${modeLabel} ${compositeBadge} ${statusBadge}</div>
                            <div class="text-sm text-zinc-400 mt-0.5 break-words">${safeArea}${safeStation ? ' • ' + safeStation : ''} • ${study.laps?.length || 0} elements • ${study.allowancePct || 12}% allowance${brokenNote}${childApprovalNote}${rejectionNote}</div>
                            <div class="text-xs text-zinc-500 mt-1">by ${safeCreatedBy} • ${safeDate}</div>
                        </div>
                        <div class="flex flex-col gap-2 w-full sm:w-auto sm:items-end shrink-0">
                            ${approveBtn ? `<div class="flex flex-wrap gap-2 justify-end w-full sm:w-auto">${approveBtn}</div>` : ''}
                            <button onclick="loadStudyIntoCapture(${study.id}, ${canEdit})" class="w-full sm:w-auto px-4 py-2 ${canEdit ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950' : 'bg-zinc-800 hover:bg-zinc-700'} rounded-2xl text-sm min-h-[44px] text-center">
                                ${canEdit ? 'Load & Edit' : 'View Only'}
                            </button>
                            <div class="flex flex-wrap gap-2 justify-end">
                                ${canDelete ? `<button onclick="deleteStudy(${study.id}); event.stopImmediatePropagation()" class="inline-flex items-center justify-center px-3 py-2 bg-red-900/60 hover:bg-red-600 text-red-300 rounded-2xl text-xs min-h-[44px] min-w-[44px]" title="Delete study (moves to Audit Log for recovery)" aria-label="Delete study"><i class="fa-solid fa-trash"></i></button>` : ''}
                                <button onclick="openStudyHistoryModal(${study.id}); event.stopImmediatePropagation();" class="inline-flex items-center justify-center px-3 py-2 bg-zinc-800 hover:bg-violet-500/20 hover:border-violet-500/50 rounded-2xl text-xs border border-transparent min-h-[44px] min-w-[44px] relative" title="View submit / approve / reject history${historyCount ? ` (${historyCount} events)` : ''}" aria-label="Study history"><i class="fa-solid fa-clock-rotate-left text-violet-400"></i>${historyCount > 0 ? `<span class="absolute -top-1 -right-1 min-w-[1rem] h-4 px-1 flex items-center justify-center rounded-full bg-violet-600 text-white text-[9px] font-bold">${historyCount > 9 ? '9+' : historyCount}</span>` : ''}</button>
                                <button onclick="exportStudyJSON(${study.id}); event.stopImmediatePropagation();" class="inline-flex items-center justify-center px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-2xl text-xs min-h-[44px] min-w-[44px]" title="Export this study as JSON" aria-label="Export study as JSON"><i class="fa-solid fa-file-code"></i></button>
                                ${isIgnitionReadyMode() && canExportReleased ? `<button onclick="exportScadaHandoff(${study.id}); event.stopImmediatePropagation();" class="inline-flex items-center justify-center px-3 py-2 bg-zinc-800 hover:bg-sky-500/20 hover:border-sky-500/50 rounded-2xl text-xs border border-transparent min-h-[44px] min-w-[44px]" title="Download Ignition SCADA handoff JSON" aria-label="Export SCADA handoff"><i class="fa-solid fa-industry text-sky-400"></i></button>` : ''}
                                <button onclick="exportStudyCSV(${study.id}); event.stopImmediatePropagation();" class="inline-flex items-center justify-center px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-2xl text-xs min-h-[44px] min-w-[44px]" title="Export study as CSV (elements/cycles)" aria-label="Export study as CSV"><i class="fa-solid fa-file-csv"></i></button>
                                <button ${idx === 0 ? 'id="tour-std-doc-btn" ' : ''}onclick="openStandardizationDocumentFromStudy(${study.id}); event.stopImmediatePropagation();" class="inline-flex items-center justify-center px-3 py-2 bg-zinc-800 hover:bg-amber-500/20 hover:border-amber-500/50 rounded-2xl text-xs border border-transparent min-h-[44px] min-w-[44px]" title="Generate Standardization Document" aria-label="Generate Standardization Document"><i class="fa-solid fa-file-lines text-amber-400"></i></button>
                            </div>
                        </div>
                    </div>
                `;
                container.appendChild(div);
            });
        }

        function filterStudiesList() {
            renderStudiesList();
        }

        // ==================== 12. CAPTURE HELPERS (NEW / RESTORED) ====================
        function refreshAreaSelect() {
            const sel = document.getElementById('area-select');
            if (!sel) return;
            const currentVal = sel.value;
            const permitted = getPermittedAreas();
            sel.innerHTML = '<option value="">Select area / cell...</option>';
            permitted.forEach(a => {
                const opt = document.createElement('option');
                opt.value = a;
                opt.textContent = a;
                sel.appendChild(opt);
            });
            const prefer = currentVal || sessionContext.areaId || '';
            const match = permitted.find((a) => areasMatch(a, prefer));
            if (match) sel.value = match;
            else if (permitted.length === 1) sel.value = permitted[0];
            syncStationSuggestions();
        }

        function populateCaptureAreas() {
            refreshAreaSelect();
        }

        function resetCaptureState() {
            // Stop any running timers
            if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
            if (modalInterval) { clearInterval(modalInterval); modalInterval = null; }

            laps = [];
            cycleTimes = [];
            workInstructions = [];
            periodicWorkItems = [];
            captureStudyId = null;
            captureChildStudyRefs = [];
            elapsedTime = 0;
            startTime = 0;
            isRunning = false;
            workflowMode = 'elements';
            cycleElementLapIndex = 0;
            cycleElementLapAnchor = 0;
            elementsDefineFinalized = false;

            // Reset UI fields safely
            const studyName = document.getElementById('study-name');
            const stationInput = document.getElementById('station-input');
            const timer = document.getElementById('timer-display');
            const total = document.getElementById('total-time');
            const lapCount = document.getElementById('lap-count');
            const avg = document.getElementById('avg-cycle');
            const finalize = document.getElementById('finalize-section');
            const allowance = document.getElementById('allowance-input');

            updateWtlReviewActions(null);
            updateCaptureHistoryButtonVisibility();

            if (studyName) studyName.value = '';
            if (stationInput) stationInput.value = '';
            const opEl = document.getElementById('study-observed-operator');
            const partEl = document.getElementById('study-part-number');
            if (opEl) opEl.value = '';
            if (partEl) partEl.value = '';
            setStudyGoalsOnUI(null);
            if (timer) timer.textContent = '00:00.00';
            if (total) total.textContent = '00:00.00';
            if (lapCount) lapCount.textContent = '0';
            if (avg) avg.textContent = '—';
            if (finalize) finalize.classList.add('hidden');

            const cycleSection = document.getElementById('cycle-observations-section');
            if (cycleSection) cycleSection.classList.add('hidden');

            if (allowance) allowance.value = 12;

            const shiftSel = document.getElementById('study-shift');
            const shiftCustom = document.getElementById('study-shift-custom');
            const shiftWrap = document.getElementById('study-shift-custom-wrap');
            if (shiftSel) shiftSel.value = 'Day';
            if (shiftCustom) shiftCustom.value = '';
            if (shiftWrap) shiftWrap.classList.add('hidden');

            // Reset buttons
            const spBtn = document.getElementById('start-pause-btn');
            const spText = document.getElementById('start-pause-text');
            if (spBtn) {
                spBtn.classList.remove('bg-red-600', 'hover:bg-red-500');
                spBtn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
            }
            if (spText) spText.textContent = 'START';

            // Clear any role warning
            const banner = document.getElementById('role-warning-banner');
            if (banner) {
                banner.className = 'hidden mb-4 px-4 py-2.5 rounded-2xl text-sm border';
                banner.innerHTML = '';
            }

            updateStats();
            updateFinalizeSection();
            renderLaps();
            renderWorkInstructions();
            renderPeriodicWork();
            renderLinkedStudiesPanel();
            updateLinkStudiesButtonVisibility();
            updateCaptureContextChip();
            updateFinalizeElementsUI();
        }

        // ==================== 13. INITIALIZATION (ENHANCED) ====================
        function init() {
            loadFromStorage();
            populateAssignedCellSelect();
            refreshAreaSelect();   // ensures capture area-select is populated

            const field = document.getElementById('assigned-cell-field');
            const wtlField = document.getElementById('assigned-wtl-areas-field');
            if (field) field.style.display = 'none';
            if (wtlField) wtlField.style.display = 'none';

            const roleSelect = document.getElementById('login-role');
            if (roleSelect) {
                roleSelect.value = 'TMO';
                toggleAssignedCellField();
            }

            bindHeaderOverflowMenu();
            syncHeaderMobileLayout();
            bindCaptureOverflowMenu();
            bindCaptureFinalizeOverflowMenu();
            bindSwipeBackNavigation();
            bindLoginEnterKey();
            updateAppVersionBadge();
            syncRecordElementButtonChrome();
            syncScadaMappingSectionVisibility();

            updateUserInfo();
            applyExternalPlantContext();
            try { updateOpsHubHomeCta(); } catch (e) { /* ignore */ }
            if (isOpsHubViewMode() && sessionContext.areaId) {
                captureSessionReadOnly = true;
                openAreaStudies();
            } else if (sessionContext.fromOpsHub && sessionContext.areaId) {
                showAreaTimerHome({ pushHistory: false, forceFresh: true });
            } else if (currentUser) {
                goToRoleHome();
            } else {
                openLoginPortal({ type: 'home' });
            }
            syncNotificationBadge();
            if (currentUser) {
                if (currentUser.role === 'TMO' || currentUser.role === 'FACILITATOR') maybeCreateDraftReminders();
                if (currentUser.role === 'WTL' || currentUser.role === 'CI') {
                    maybeCreateWtlStaleSubmittedAlerts();
                    maybeCreateWtlApprovalNudges();
                }
                maybeAutoStartGuidedTour();
            }

            const dateInput = document.getElementById('study-date');
            if (dateInput && !dateInput.value) {
                dateInput.value = new Date().toISOString().split('T')[0];
            }

            // Keyboard shortcuts (Space = start/pause, L = lap when running)
            document.addEventListener('keydown', e => {
                if (e.target.tagName === 'INPUT' || e.target.isContentEditable) return;
                const captureVisible = !document.getElementById('view-capture').classList.contains('hidden');
                if (!captureVisible) return;

                if (e.code === 'Space') {
                    e.preventDefault();
                    toggleStartPause();
                }
                if (e.key.toLowerCase() === 'l' && isRunning) {
                    e.preventDefault();
                    handleLapButton();
                }
                if (e.key.toLowerCase() === 'e' && isRunning && workflowMode === 'cycles' && laps.length > 0) {
                    e.preventDefault();
                    handleElementLapInCycles();
                }
            });

            // Default instructions
            setTimeout(() => {
                const instr = document.getElementById('mode-instructions');
                if (instr && instr.innerHTML.trim() === '') {
                    instr.innerHTML = `<strong>Define Elements:</strong> Time each task element once. Use ELEMENT LAP to split.`;
                }
            }, 100);

            // Populate takt UI (including Available Work Time) from default input values on load
            calculateTAKT();
            initLinkedStudiesCollapse();
            initPeriodicWorkCollapse();
            initWorkInstructionsCollapse();
            syncWactContributionToggleUI();
            registerServiceWorker();
            initPwaSupport();
            if (!window.__guidedTourResizeBound) {
                window.__guidedTourResizeBound = true;
                let tourResizeTimer = null;
                window.addEventListener('resize', () => {
                    if (!guidedTourActive) return;
                    clearTimeout(tourResizeTimer);
                    tourResizeTimer = setTimeout(() => refreshGuidedTourIfActive(), 120);
                });
            }
        }

        window.onload = init;

        // ============================================================
        //  RESTORED + IMPLEMENTED FUNCTIONS (v2.5 complete build)
        //  Organized in clear sections for easier future edits.
        // ============================================================

        // ---------- Core navigation & mode ----------
        function switchView(view, options = {}) {
            const { pushHistory = true } = options;
            if (view === 'shop-map' || view === 'area-hub') {
                if (goOpsHome()) return;
                view = currentUser ? 'capture' : 'login';
            }
            const current = getCurrentView();
            if (pushHistory && current && current !== view && NAVIGABLE_VIEWS.has(current) && NAVIGABLE_VIEWS.has(view)) {
                navStack.push(current);
            }

            document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
            const target = document.getElementById('view-' + view);
            if (target) target.classList.remove('hidden');
            updateHeaderBackButton(view);

            const mobileBar = document.getElementById('capture-finalize-bar');
            const captureView = document.getElementById('view-capture');
            if (view !== 'capture') {
                if (mobileBar) mobileBar.classList.add('hidden');
                if (captureView) captureView.classList.remove('capture-finalize-pad');
                closeCaptureFinalizeOverflowMenu();
            }

            if (view === 'shop-map' || view === 'area-hub') {
                return;
            }
            if (view === 'admin-home' || view === 'tmo-home' || view === 'wtl-home' || view === 'operator-home') {
                renderHomeAccessAreas();
            }
            if (view === 'studies') {
                renderStudiesList();
                syncNotificationBadge();
            }
            if (view === 'notifications') {
                renderNotificationsPanel();
                syncNotificationBadge();
            }
            if (view === 'capture') {
                refreshAreaSelect();
                initLinkedStudiesCollapse();
                initPeriodicWorkCollapse();
                initWorkInstructionsCollapse();
                renderWorkInstructions();
                renderLinkedStudiesPanel();
                updateCaptureContextChip();
                syncCaptureStatLabel();
                updateCapturePeriodicBadge();
                closeCaptureOverflowMenu();
                closeCaptureFinalizeOverflowMenu();
                updateFinalizeSection();
                updateFinalizeElementsUI();
                if (captureOpenStudyDetailsOnShow) {
                    captureOpenStudyDetailsOnShow = false;
                    openStudyDetailsPanel();
                }
            }
            updateSessionContextChip();
            refreshGuidedTourIfActive();
        }

        const CYCLES_COMBO_TIP_KEY = 'timetrack_cycles_combo_tip_dismissed_v20';

        function isCyclesComboTipDismissed() {
            return localStorage.getItem(CYCLES_COMBO_TIP_KEY) === '1';
        }

        function dismissCyclesComboTip() {
            localStorage.setItem(CYCLES_COMBO_TIP_KEY, '1');
            updateCyclesComboTip();
        }

        function updateCyclesComboTip() {
            const tip = document.getElementById('cycles-combo-tip');
            const text = document.getElementById('cycles-combo-tip-text');
            if (!tip) return;

            const show = workflowMode === 'cycles' && !isCyclesComboTipDismissed();
            tip.classList.toggle('hidden', !show);

            if (show && text) {
                if (laps.length > 0) {
                    text.innerHTML = `<strong>Quick tip:</strong> Tap <strong>ELEMENT LAP</strong> each time the operator changes tasks — it records a split to the next element while the timer keeps running. Tap <strong>RECORD CYCLE</strong> at the end of the full cycle to save total time and reset. Mix both freely.`;
                } else {
                    text.innerHTML = `<strong>Quick tip:</strong> Define your element list in <strong>Define Elements</strong> first. Then use <strong>ELEMENT LAP</strong> for isolated element times and <strong>RECORD CYCLE</strong> for full cycle totals.`;
                }
            }
        }

        function setWorkflowMode(mode) {
            workflowMode = mode;
            syncCaptureStatLabel();

            const elBtn = document.getElementById('mode-elements');
            const cyBtn = document.getElementById('mode-cycles');
            const lapText = document.getElementById('lap-btn-text');
            const lapBtn = document.getElementById('lap-btn');
            const instr = document.getElementById('mode-instructions');

            const lapEmeraldClasses = ['bg-emerald-700', 'hover:bg-emerald-600', 'bg-emerald-600', 'hover:bg-emerald-500', 'text-white'];
            const lapAmberClasses = ['bg-amber-500', 'hover:bg-amber-400', 'text-zinc-950'];

            if (mode === 'elements') {
                elementsDefineFinalized = false;
                if (elBtn) { elBtn.classList.add('bg-amber-500', 'text-zinc-950'); elBtn.classList.remove('bg-emerald-700', 'text-white'); }
                if (cyBtn) { cyBtn.classList.add('bg-emerald-700', 'text-white'); cyBtn.classList.remove('bg-amber-500', 'text-zinc-950'); }
                if (lapBtn) {
                    lapBtn.classList.remove(...lapEmeraldClasses);
                    lapAmberClasses.forEach(c => lapBtn.classList.add(c));
                    lapBtn.title = 'Record this element and advance to the next';
                    lapBtn.setAttribute('aria-label', 'Record Element — split and define next element');
                }
                if (lapText) lapText.textContent = 'RECORD ELEMENT';
                if (instr) {
                    instr.innerHTML = `<strong>Define Elements:</strong> Time each task element once. Use <strong>ELEMENT LAP</strong> to split, or <strong>FINALIZE ELEMENTS</strong> on the last task to record it and pause without losing time.`;
                    instr.className = `mb-4 px-4 py-3 rounded-2xl text-sm border bg-zinc-900 border-zinc-700 text-zinc-300`;
                }
            } else {
                if (cyBtn) { cyBtn.classList.add('bg-emerald-600', 'hover:bg-emerald-500', 'text-white'); cyBtn.classList.remove('bg-emerald-700', 'text-white'); }
                if (elBtn) { elBtn.classList.remove('bg-amber-500', 'text-zinc-950'); elBtn.classList.add('bg-emerald-700', 'text-white'); }
                if (lapBtn) {
                    lapBtn.classList.remove(...lapAmberClasses);
                    lapBtn.classList.add('bg-emerald-700', 'hover:bg-emerald-600', 'text-white');
                    lapBtn.title = 'Record full cycle time and reset timer';
                    lapBtn.setAttribute('aria-label', 'Record Cycle — save full cycle time');
                }
                if (lapText) lapText.textContent = 'RECORD CYCLE';
                if (instr) {
                    const elementTotal = getElementCycleTotal();
                    const elementLapHint = laps.length > 0
                        ? ` Use <strong>ELEMENT LAP</strong> to isolate elements during a cycle; <strong>RECORD CYCLE</strong> saves the full cycle time.`
                        : '';
                    if (cycleTimes.length === 0 && (elementTotal > 0 || elapsedTime > 0)) {
                        const pending = elapsedTime > 0 ? elapsedTime : elementTotal;
                        instr.innerHTML = `<strong>Time Cycles:</strong> Press <strong>RECORD CYCLE</strong> to save your element breakdown (${formatTime(pending)}) as Cycle #1, then record additional full cycles.${elementLapHint}`;
                    } else {
                        instr.innerHTML = `<strong>Time Cycles:</strong> Run full cycles. Press RECORD CYCLE at end of each full cycle. Timer auto-resets.${elementLapHint}`;
                    }
                    instr.className = `mb-4 px-4 py-3 rounded-2xl text-sm border bg-emerald-950/40 border-emerald-800 text-emerald-300`;
                }
                resetCycleElementLapPointer();
            }
            renderLaps();
            updateCopyTemplateButtonVisibility();
            updateLinkStudiesButtonVisibility();
            updateCyclesComboTip();
            updateFinalizeElementsUI();
            syncRecordElementButtonChrome();
        }

        // ---------- Entry points ----------
        function startNewStudyAsAdmin() {
            if (!requireAuth({ type: 'create' })) return;
            startNewStudyInSessionArea();
        }

        function startNewStudyAsTMO() {
            if (!requireAuth({ type: 'create' })) return;
            startNewStudyInSessionArea();
        }

        function openManageModal(initialTab) {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            if (initialTab === 'docs') {
                openAdminHelpModal();
                return;
            }
            const modal = document.getElementById('manage-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            switchManageTab(initialTab || 'areas');
            if (!initialTab || initialTab === 'areas') renderManageAreas();
            if (!initialTab || initialTab === 'users') renderManageUsers();
        }

        function openAdminHelpModal() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const modal = document.getElementById('admin-help-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeAdminHelpModal() {
            const modal = document.getElementById('admin-help-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function onManageTabSelectChange() {
            const sel = document.getElementById('manage-tab-select');
            if (sel) switchManageTab(sel.value);
        }

        function syncManageTabSelect(tab) {
            const sel = document.getElementById('manage-tab-select');
            if (sel && sel.value !== tab) sel.value = tab;
        }

        function closeManageModal() {
            manageModalBackdropDown = false;
            const modal = document.getElementById('manage-modal');
            if (modal) {
                modal.classList.remove('flex');
                modal.classList.add('hidden');
            }
            refreshAreaSelect();
            populateAssignedCellSelect();
            saveToStorage();
        }

        function onManageModalBackdropMouseDown(e) {
            manageModalBackdropDown = (e.target === e.currentTarget);
        }

        function onManageModalBackdropClick(e) {
            if (e.target === e.currentTarget && manageModalBackdropDown) {
                closeManageModal();
            }
            manageModalBackdropDown = false;
        }

        function switchManageTab(tab) {
            if (tab === 'docs') {
                openAdminHelpModal();
                return;
            }
            currentManageTab = tab;
            const areasTab = document.getElementById('manage-areas-tab');
            const usersTab = document.getElementById('manage-users-tab');
            const brandingTab = document.getElementById('manage-branding-tab');
            const areasBtn = document.getElementById('manage-tab-areas');
            const usersBtn = document.getElementById('manage-tab-users');
            const brandingBtn = document.getElementById('manage-tab-branding');
            const tabBtns = [areasBtn, usersBtn, brandingBtn];
            const tabPanels = [areasTab, usersTab, brandingTab];

            tabPanels.forEach(panel => { if (panel) panel.classList.add('hidden'); });
            tabBtns.forEach(btn => {
                if (!btn) return;
                btn.classList.remove('is-active', 'text-emerald-400');
                btn.classList.add('text-zinc-400');
            });

            if (tab === 'areas') {
                if (areasTab) areasTab.classList.remove('hidden');
                if (areasBtn) { areasBtn.classList.add('is-active', 'text-emerald-400'); areasBtn.classList.remove('text-zinc-400'); }
            } else if (tab === 'branding') {
                if (brandingTab) brandingTab.classList.remove('hidden');
                if (brandingBtn) { brandingBtn.classList.add('is-active', 'text-emerald-400'); brandingBtn.classList.remove('text-zinc-400'); }
                syncCompanyBrandingFormUI();
            } else {
                if (usersTab) usersTab.classList.remove('hidden');
                if (usersBtn) { usersBtn.classList.add('is-active', 'text-emerald-400'); usersBtn.classList.remove('text-zinc-400'); }
                const cellSel = document.getElementById('new-tmo-cell');
                if (cellSel) {
                    cellSel.innerHTML = '';
                    areas.forEach(a => {
                        const o = document.createElement('option'); o.value = a; o.textContent = a; cellSel.appendChild(o);
                    });
                }
                renderManageUsers();
            }
            syncManageTabSelect(tab);
        }

        function renderManageAreas() {
            const container = document.getElementById('manage-areas-list');
            if (!container) return;
            container.innerHTML = '';
            areas.forEach((area, idx) => {
                const studyCount = studies.filter(s => s.area === area).length;
                const div = document.createElement('div');
                div.className = 'flex items-center justify-between bg-zinc-950 border border-zinc-700 rounded-2xl px-4 py-3';
                div.innerHTML = `
                    <div>
                        <span class="font-mono font-semibold text-lg">${area}</span>
                        <span class="text-xs text-zinc-500 ml-2">${studyCount} ${studyCount === 1 ? 'study' : 'studies'}</span>
                    </div>
                `;
                container.appendChild(div);
            });
        }

        function addNewArea() {
            const input = document.getElementById('new-area-input');
            if (!input) return;
            const name = input.value.trim().toUpperCase();
            if (!name) return;
            if (areas.includes(name)) { showToast('Area already exists', 'warn'); return; }

            areas.push(name);

            const expectedTMO = 'TMO' + name.replace(/\D/g, '').padStart(2, '0');
            if (!users.find(u => u.assignedCell === name)) {
                users.push({ id: Date.now(), name: expectedTMO, role: 'TMO', assignedCell: name });
            }

            saveToStorage();
            input.value = '';
            renderManageAreas();
            renderManageUsers();
            refreshAreaSelect();
            populateAssignedCellSelect();
        }

        function renderManageUsers() {
            const container = document.getElementById('manage-users-list');
            if (!container) return;
            container.innerHTML = '';

            const tmoUsers = users.filter(u => u.role === 'TMO');
            const tmoBlock = document.createElement('div');
            tmoBlock.innerHTML = '<div class="text-xs text-zinc-400 mb-2 tracking-widest">TMO ASSIGNMENTS</div>';
            if (tmoUsers.length === 0) {
                tmoBlock.innerHTML += '<div class="text-zinc-500 text-sm py-2 mb-4">No TMO assignments yet.</div>';
            } else {
                const table = document.createElement('table');
                table.className = 'w-full text-sm mb-6';
                table.innerHTML = `
                    <thead class="text-xs text-zinc-400">
                        <tr class="border-b border-zinc-700">
                            <th class="text-left py-2 px-3">TMO Name</th>
                            <th class="text-left py-2 px-3">Assigned Cell</th>
                            <th class="text-right py-2 px-3 w-20">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-zinc-800"></tbody>
                `;
                const tbody = table.querySelector('tbody');
                tmoUsers.forEach((user) => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td class="py-2.5 px-3 font-mono">${user.name}</td>
                        <td class="py-2.5 px-3">
                            <select onchange="changeUserCell(${user.id}, this.value)" class="bg-zinc-800 border border-zinc-700 text-xs rounded-xl px-2 py-1">
                                ${areas.map(a => `<option value="${a}" ${a === user.assignedCell ? 'selected' : ''}>${a}</option>`).join('')}
                            </select>
                        </td>
                        <td class="py-2.5 px-3 text-right">
                            <button onclick="deleteUser(${user.id}); event.stopImmediatePropagation()" class="text-red-400 hover:text-red-500 text-xs px-2">Remove</button>
                        </td>
                    `;
                    tbody.appendChild(tr);
                });
                tmoBlock.appendChild(table);
            }
            container.appendChild(tmoBlock);

            const wtlUsers = users.filter(u => u.role === 'WTL');
            const wtlBlock = document.createElement('div');
            wtlBlock.className = 'mt-2 pt-4 border-t border-zinc-800';
            wtlBlock.innerHTML = '<div class="text-xs text-zinc-400 mb-2 tracking-widest">WTL ASSIGNMENTS</div>';
            if (wtlUsers.length === 0) {
                wtlBlock.innerHTML += '<div class="text-zinc-500 text-sm py-2 mb-4">No WTL users yet.</div>';
            } else {
                wtlUsers.forEach(user => {
                    const row = document.createElement('div');
                    row.className = 'flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-zinc-950 border border-zinc-700 rounded-2xl px-4 py-3 mb-2';
                    const areaList = (user.assignedCells || []).join(', ') || '—';
                    row.innerHTML = `
                        <div>
                            <span class="font-mono font-semibold">${user.name}</span>
                            <span class="text-xs text-zinc-500 ml-2">${areaList}</span>
                        </div>
                        <button onclick="deleteUser(${user.id}); event.stopImmediatePropagation()" class="text-red-400 hover:text-red-500 text-xs px-3 py-2 min-h-[44px]">Remove</button>
                    `;
                    wtlBlock.appendChild(row);
                });
            }
            container.appendChild(wtlBlock);
            populateWTLAreaCheckboxes('new-wtl-areas', 'new-wtl-area');
        }

        function addNewWTL() {
            const nameInput = document.getElementById('new-wtl-name');
            if (!nameInput) return;
            const name = nameInput.value.trim().toUpperCase();
            const selectedAreas = [...document.querySelectorAll('#new-wtl-areas input:checked')].map(cb => cb.value);
            if (!name) { showToast('Enter a WTL name.', 'warn'); return; }
            if (selectedAreas.length === 0) { showToast('Select at least one area.', 'warn'); return; }
            if (users.find(u => u.name === name && u.role === 'WTL')) {
                showToast('This WTL name already exists.', 'warn');
                return;
            }
            users.push({ id: Date.now(), name, role: 'WTL', assignedCells: selectedAreas });
            saveToStorage();
            nameInput.value = '';
            document.querySelectorAll('#new-wtl-areas input:checked').forEach(cb => { cb.checked = false; });
            renderManageUsers();
        }

        function changeUserCell(userId, newCell) {
            const user = users.find(u => u.id === userId);
            if (user) {
                user.assignedCell = newCell;
                saveToStorage();
                renderManageUsers();
            }
        }

        function addNewTMO(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const nameInput = document.getElementById('new-tmo-name');
            const cellSel = document.getElementById('new-tmo-cell');
            if (!nameInput || !cellSel) return;
            const name = nameInput.value.trim().toUpperCase();
            const cell = cellSel.value;
            if (!name || !cell) return;
            if (users.find(u => u.name === name && u.assignedCell === cell)) {
                showToast('This TMO is already assigned to that cell', 'warn');
                return;
            }
            users.push({ id: Date.now(), name, role: 'TMO', assignedCell: cell });
            saveToStorage();
            renderManageUsers();
        }

        function deleteUser(userId) {
            if (!confirm('Remove this user assignment?')) return;
            users = users.filter(u => u.id !== userId);
            saveToStorage();
            renderManageUsers();
        }

        function showGlobalSettings() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const modal = document.getElementById('admin-settings-modal');
            if (!modal) return;
            syncCompanyBrandingFormUI();
            syncSecuritySettingsUI();
            syncNotificationSettingsUI();
            syncIntegrationSettingsUI();
            updateBackupStatusLine();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeAdminSettingsModal() {
            const modal = document.getElementById('admin-settings-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function permanentlyDeleteAllStudies() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            if (!confirm('PERMANENTLY delete ALL studies and audit log entries? This cannot be undone.')) return;
            if (!confirm('Final warning: every active and soft-deleted study will be erased. Continue?')) return;
            studies = [];
            deletedStudies = [];
            captureStudyId = null;
            saveToStorage();
            showToast('All studies permanently deleted');
            closeAdminSettingsModal();
            const studiesView = document.getElementById('view-studies');
            if (studiesView && !studiesView.classList.contains('hidden')) renderStudiesList();
        }

        function resetAllTMOAssignments() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            if (!confirm('Reset ALL TMO/WTL assignments to default TMOs (one per area)? Custom assignments will be lost.')) return;
            if (!confirm('This cannot be undone without re-entering WTL assignments. Continue?')) return;
            users = [];
            const baseAreas = areas.length ? areas : ["ASM02", "ASM05", "ASM07", "ASM11", "ASM55"];
            baseAreas.forEach((area, idx) => {
                users.push({
                    id: Date.now() + idx,
                    name: 'TMO' + area.replace(/\D/g, '').padStart(2, '0'),
                    role: 'TMO',
                    assignedCell: area
                });
            });
            saveToStorage();
            showToast('TMO/WTL assignments reset to defaults');
            closeAdminSettingsModal();
            const manageModal = document.getElementById('manage-modal');
            if (manageModal && manageModal.classList.contains('flex')) renderManageUsers();
        }

        function clearAllNotifications() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            notifications = [];
            saveToStorage();
            syncNotificationBadge();
            showToast('All notifications cleared');
            if (getCurrentView() === 'notifications') renderNotificationsPanel();
        }

        function fullFactoryReset() {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            if (!confirm('Hard reset ALL local data (studies, users, settings)? This cannot be undone.')) return;
            localStorage.clear();
            location.reload();
        }

        // ---------- Takt / TACT ----------
        // UI-only helper: mirrors the existing (shiftHrs * 3600) - (breaksMin * 60) math for display.
        // Does not alter takt calculation — keeps Available Work Time visible for first-time users.
        function updateTaktAvailableWorkTimeDisplay(shiftHrs, breaksMin, availableSec) {
            const availMinEl = document.getElementById('takt-available-min');
            const availFormulaEl = document.getElementById('takt-available-formula');
            if (!availMinEl || !availFormulaEl) return;

            if (!shiftHrs || shiftHrs <= 0) {
                availMinEl.textContent = '—';
                availFormulaEl.textContent = '= (shift hours × 60) – breaks/NVA';
                return;
            }

            const availableMin = Math.round(availableSec / 60);
            availMinEl.textContent = availableMin.toLocaleString();
            availFormulaEl.textContent = `= (${shiftHrs} × 60) – ${breaksMin}`;
        }

        function calculateTAKT() {
            const demandEl = document.getElementById('takt-demand');
            const shiftEl = document.getElementById('takt-shift-hours');
            const breaksEl = document.getElementById('takt-breaks-min');
            const taktDisplay = document.getElementById('takt-time-display');
            const wactDisplay = document.getElementById('wact-display');
            const headEl = document.getElementById('takt-headroom');
            const statusEl = document.getElementById('takt-status-text');

            if (!demandEl || !shiftEl || !breaksEl || !taktDisplay) return;

            const demand = parseFloat(demandEl.value) || 0;
            const shiftHrs = parseFloat(shiftEl.value) || 0;
            const breaksMin = parseFloat(breaksEl.value) || 0;

            if (demand <= 0 || shiftHrs <= 0) {
                taktDisplay.textContent = '—';
                if (wactDisplay) wactDisplay.textContent = '—';
                if (headEl) headEl.textContent = '—';
                if (statusEl) statusEl.textContent = '';
                updateTaktAvailableWorkTimeDisplay(shiftHrs, breaksMin, 0);
                return;
            }

            const availableSec = (shiftHrs * 3600) - (breaksMin * 60);
            updateTaktAvailableWorkTimeDisplay(shiftHrs, breaksMin, availableSec);

            if (availableSec <= 0) {
                taktDisplay.textContent = '—';
                return;
            }

            const takt = computeTaktSeconds(demand, shiftHrs, breaksMin);
            taktDisplay.textContent = takt ? takt.toLocaleString() : '—';

            const wact = getCurrentWACT();
            if (wactDisplay) {
                wactDisplay.textContent = wact > 0 ? formatTime(wact) : '—';
            }

            const headBase = 'takt-result-value font-mono font-semibold mt-1';
            if (headEl && statusEl) {
                if (wact > 0 && takt > 0) {
                    const ratio = wact / takt;
                    const headroomPct = Math.round((1 - ratio) * 100);
                    if (ratio <= 0.85) {
                        headEl.textContent = `+${headroomPct}%`; headEl.className = `${headBase} text-emerald-400`;
                        statusEl.textContent = 'This station is faster than Takt — buffer at this station'; statusEl.className = 'text-xs mt-0.5 font-medium text-emerald-400';
                    } else if (ratio <= 0.95) {
                        headEl.textContent = `+${headroomPct}%`; headEl.className = `${headBase} text-amber-400`;
                        statusEl.textContent = 'Small buffer at this station — watch cycle times'; statusEl.className = 'text-xs mt-0.5 font-medium text-amber-400';
                    } else if (ratio <= 1.0) {
                        headEl.textContent = `+${headroomPct}%`; headEl.className = `${headBase} text-orange-400`;
                        statusEl.textContent = 'This station barely meets Takt — review elements'; statusEl.className = 'text-xs mt-0.5 font-medium text-orange-400';
                    } else {
                        const over = Math.round((ratio - 1) * 100);
                        headEl.textContent = `-${over}%`; headEl.className = `${headBase} text-red-400`;
                        statusEl.textContent = 'This station is behind Takt — review elements'; statusEl.className = 'text-xs mt-0.5 font-medium text-red-400';
                    }
                } else {
                    headEl.textContent = '—';
                    headEl.className = `${headBase} text-zinc-500`;
                    statusEl.textContent = 'Complete this station study, then compare WACT to Takt';
                    statusEl.className = 'text-xs mt-0.5 font-medium text-zinc-500';
                }
            }
            updateOEEPerformanceCard();
        }

        function refreshTAKT() {
            calculateTAKT();
        }

        // ---------- Line Balance & Reporting (ADMIN) ----------
        function openLineReportModal() {
            if (!can('manageLayout', currentUser)) {
                showToast(canDenialReason('manageLayout', currentUser), 'warn');
                return;
            }
            const modal = document.getElementById('line-report-modal');
            const areasEl = document.getElementById('line-report-areas');
            if (!modal || !areasEl) return;

            lineReportSelectedAreas = lineReportSelectedAreas.filter(a => areas.includes(a));
            if (lineReportSelectedAreas.length === 0 && areas.length > 0) {
                lineReportSelectedAreas = [areas[0]];
            }

            renderLineReportAreaCheckboxes();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            renderLineReportContent();
        }

        function closeLineReportModal() {
            const modal = document.getElementById('line-report-modal');
            if (modal) {
                modal.classList.remove('flex');
                modal.classList.add('hidden');
            }
        }

        function renderLineReportAreaCheckboxes() {
            const areasEl = document.getElementById('line-report-areas');
            if (!areasEl) return;
            const atMax = lineReportSelectedAreas.length >= LINE_REPORT_MAX_AREAS;
            areasEl.innerHTML = '';
            areas.forEach(area => {
                const checked = lineReportSelectedAreas.includes(area);
                const disabled = !checked && atMax;
                const label = document.createElement('label');
                label.className = 'line-report-area-chip' + (disabled ? ' opacity-50' : '');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.className = 'line-report-area-cb';
                cb.value = area;
                cb.checked = checked;
                cb.disabled = disabled;
                cb.onchange = () => onLineReportAreaToggle(cb);
                const span = document.createElement('span');
                span.textContent = area;
                label.appendChild(cb);
                label.appendChild(span);
                areasEl.appendChild(label);
            });
        }

        function onLineReportAreaToggle(cb) {
            const area = cb.value;
            if (cb.checked) {
                if (lineReportSelectedAreas.length >= LINE_REPORT_MAX_AREAS) {
                    cb.checked = false;
                    return;
                }
                if (!lineReportSelectedAreas.includes(area)) lineReportSelectedAreas.push(area);
            } else {
                if (lineReportSelectedAreas.length <= 1) {
                    cb.checked = true;
                    return;
                }
                lineReportSelectedAreas = lineReportSelectedAreas.filter(a => a !== area);
            }
            renderLineReportAreaCheckboxes();
            renderLineReportContent();
        }

        function getLineReportStudies(area) {
            return studies.filter(s => studyMatchesArea(s, area));
        }

        function getLineReportStudiesForAreas(areaList) {
            if (!areaList || areaList.length === 0) return [];
            return studies.filter(s =>
                areaList.some((a) => studyMatchesArea(s, a))
            );
        }

        function getLineReportStationKeys(stationGroups) {
            return Object.keys(stationGroups).sort((a, b) => {
                const maxA = Math.max(...stationGroups[a].map(s => getStudyMetrics(s).wactSec || 0));
                const maxB = Math.max(...stationGroups[b].map(s => getStudyMetrics(s).wactSec || 0));
                return maxB - maxA;
            });
        }

        function appendLineReportChartBars(chartEl, areaStudies, stationGroups, stationKeys, agg, maxScale) {
            const { lineTactSec, customerTaktSec } = agg;
            stationKeys.forEach(stationKey => {
                const groupStudies = stationGroups[stationKey];
                const groupRows = groupStudies
                    .map(study => ({ study, ...getStudyMetrics(study) }))
                    .filter(r => r.wactSec > 0)
                    .sort((a, b) => b.wactSec - a.wactSec);
                if (groupRows.length === 0) return;

                const stationMax = Math.max(...groupRows.map(r => r.wactSec));
                const header = document.createElement('div');
                header.className = 'line-station-header';
                header.textContent = `${stationKey.toUpperCase()} — max WACT ${stationMax}s (${groupRows.length} ${groupRows.length === 1 ? 'study' : 'studies'})`;
                chartEl.appendChild(header);

                groupRows.forEach(row => {
                    const pct = Math.round((row.wactSec / maxScale) * 100);
                    const isBottleneck = row.wactSec === lineTactSec;
                    const taktMarkerPct = customerTaktSec ? Math.round((customerTaktSec / maxScale) * 100) : null;
                    const barRow = document.createElement('div');
                    barRow.className = 'line-bar-row';
                    barRow.innerHTML = `
                        <div class="line-bar-label" title="${row.study.studyName}">${row.study.studyName}</div>
                        <div class="line-bar-track">
                            <div class="line-bar-fill${isBottleneck ? ' bottleneck' : ''}" style="width:${pct}%"></div>
                            ${taktMarkerPct !== null ? `<div class="line-takt-marker" style="left:${taktMarkerPct}%" title="Customer Takt: ${customerTaktSec}s"></div>` : ''}
                        </div>
                        <div class="line-bar-value font-mono text-xs w-14 text-right">${row.wactSec}s</div>
                    `;
                    chartEl.appendChild(barRow);
                });
            });
        }

        function appendLineReportStudyTable(tbody, areaStudies, stationGroups, stationKeys, showAreaColumn) {
            stationKeys.forEach(stationKey => {
                const groupStudies = stationGroups[stationKey];
                const groupMax = Math.max(...groupStudies.map(s => getStudyMetrics(s).wactSec || 0));
                const colSpan = showAreaColumn ? 7 : 6;
                const headerTr = document.createElement('tr');
                headerTr.className = 'bg-zinc-900/80';
                headerTr.innerHTML = `
                    <td colspan="${colSpan}" class="py-2 px-3 font-semibold text-emerald-400">
                        ${stationKey}
                        <span class="text-zinc-500 font-normal ml-2">${groupStudies.length} ${groupStudies.length === 1 ? 'study' : 'studies'}${groupMax > 0 ? ` · station max WACT ${groupMax}s` : ''}</span>
                    </td>
                `;
                tbody.appendChild(headerTr);

                groupStudies.forEach(study => {
                    const m = getStudyMetrics(study);
                    const va = study.metrics?.pctVa != null
                        ? study.metrics
                        : computeStudyVaBreakdown(study, study.allowancePct || 12);
                    const pctVaDisplay = va.pctVa != null ? `${va.pctVa}%` : '—';
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        ${showAreaColumn ? `<td class="py-2 px-3 text-zinc-400 font-mono text-xs">${study.area || '—'}</td>` : ''}
                        <td class="py-2 px-3 font-medium ${showAreaColumn ? '' : 'pl-5'}">${study.studyName}</td>
                        <td class="py-2 px-3 text-right font-mono">${study.laps?.length || 0}</td>
                        <td class="py-2 px-3 text-right font-mono">${m.wactSec > 0 ? m.wactSec : '—'}</td>
                        <td class="py-2 px-3 text-right font-mono">${m.taktSec ? m.taktSec : '—'}</td>
                        <td class="py-2 px-3 text-right font-mono">${m.headroomPct !== null ? (m.headroomPct >= 0 ? '+' : '') + m.headroomPct + '%' : '—'}</td>
                        <td class="py-2 px-3 text-right font-mono">${pctVaDisplay}</td>
                    `;
                    tbody.appendChild(tr);
                });
            });
        }

        function renderLineReportAreaComparison(selectedAreas, comparisonEl) {
            if (!comparisonEl) return;
            if (selectedAreas.length < 2) {
                comparisonEl.classList.add('hidden');
                comparisonEl.innerHTML = '';
                return;
            }
            comparisonEl.classList.remove('hidden');
            const areaStats = selectedAreas.map(area => {
                const areaStudies = getLineReportStudies(area);
                const agg = getLineReportAggregates(areaStudies);
                const stationCount = Object.keys(groupStudiesByStation(areaStudies)).length;
                return { area, areaStudies, agg, stationCount };
            });
            const crossAgg = getLineReportAggregates(getLineReportStudiesForAreas(selectedAreas));

            let html = `
                <div class="text-xs font-medium text-zinc-400 mb-2 tracking-widest">AREA COMPARISON</div>
                <div class="overflow-x-auto bg-zinc-950 border border-zinc-800 rounded-2xl">
                    <table>
                        <thead class="text-zinc-400 border-b border-zinc-800">
                            <tr>
                                <th class="text-left">Area</th>
                                <th class="text-right">Studies</th>
                                <th class="text-right">Stations</th>
                                <th class="text-right">Line TACT (s)</th>
                                <th class="text-right">Balance (%)</th>
                                <th class="text-left">Bottleneck</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-zinc-800">
            `;
            areaStats.forEach(({ area, areaStudies, agg, stationCount }) => {
                const bn = agg.bottleneck
                    ? `${getStationLabel(agg.bottleneck.study)} — ${agg.bottleneck.study.studyName}`
                    : '—';
                html += `
                    <tr>
                        <td class="font-semibold">${area}</td>
                        <td class="text-right font-mono">${areaStudies.length}</td>
                        <td class="text-right font-mono">${stationCount}</td>
                        <td class="text-right font-mono">${agg.lineTactSec > 0 ? agg.lineTactSec : '—'}</td>
                        <td class="text-right font-mono">${agg.balancePct !== null ? agg.balancePct + '%' : '—'}</td>
                        <td class="text-zinc-400">${bn}</td>
                    </tr>
                `;
            });
            html += `
                        </tbody>
                    </table>
                </div>
                <div class="text-[10px] text-zinc-500 mt-2">Cross-area slowest WACT: <strong class="text-zinc-400">${crossAgg.lineTactSec > 0 ? crossAgg.lineTactSec + 's' : '—'}</strong>${crossAgg.bottleneck ? ` (${crossAgg.bottleneck.study.area} · ${crossAgg.bottleneck.study.studyName})` : ''}</div>
            `;
            comparisonEl.innerHTML = html;
        }

        function renderLineReportContent() {
            const summaryEl = document.getElementById('line-report-summary');
            const chartEl = document.getElementById('line-report-chart');
            const tableEl = document.getElementById('line-report-table');
            const comparisonEl = document.getElementById('line-report-comparison');
            if (!chartEl || !tableEl) return;

            const selectedAreas = lineReportSelectedAreas.filter(a => areas.includes(a));
            if (selectedAreas.length === 0) {
                if (summaryEl) summaryEl.textContent = 'Select at least one area to view line balance.';
                chartEl.innerHTML = '<div class="text-zinc-500 text-sm py-4 text-center">No area selected.</div>';
                tableEl.innerHTML = '';
                if (comparisonEl) { comparisonEl.classList.add('hidden'); comparisonEl.innerHTML = ''; }
                return;
            }

            renderLineReportAreaComparison(selectedAreas, comparisonEl);
            const isMulti = selectedAreas.length > 1;
            const allStudies = getLineReportStudiesForAreas(selectedAreas);

            chartEl.innerHTML = '';
            if (allStudies.length === 0) {
                const areaLabel = selectedAreas.join(', ');
                if (summaryEl) {
                    summaryEl.textContent = `No studies found for ${areaLabel}. Create and save station studies in these areas first.`;
                }
                chartEl.innerHTML = '<div class="text-zinc-500 text-sm py-4 text-center">No data to chart.</div>';
                tableEl.innerHTML = '<div class="text-zinc-500 text-sm py-4 text-center px-4">No studies in selected areas.</div>';
                return;
            }

            const combinedAgg = getLineReportAggregates(allStudies);
            const globalMaxScale = Math.max(combinedAgg.lineTactSec, combinedAgg.customerTaktSec || 0) * 1.05 || 1;

            if (summaryEl) {
                if (isMulti) {
                    const pills = [
                        `<span class="line-metric-pill"><strong>Areas:</strong> ${selectedAreas.length}</span>`,
                        `<span class="line-metric-pill"><strong>Studies:</strong> ${allStudies.length}</span>`,
                        combinedAgg.lineTactSec > 0 ? `<span class="line-metric-pill"><strong>Cross-area TACT:</strong> ${combinedAgg.lineTactSec}s</span>` : '',
                        combinedAgg.balancePct !== null ? `<span class="line-metric-pill"><strong>Cross-area Balance:</strong> ${combinedAgg.balancePct}%</span>` : ''
                    ].filter(Boolean).join('');
                    summaryEl.innerHTML = `<div class="mb-1.5">Comparing <strong>${selectedAreas.join(', ')}</strong> — ${allStudies.length} studies total. Each area section below uses its own line TACT (slowest WACT in that area).</div><div>${pills}</div>`;
                } else {
                    const area = selectedAreas[0];
                    const areaStudies = getLineReportStudies(area);
                    const stationGroups = groupStudiesByStation(areaStudies);
                    const stationKeys = getLineReportStationKeys(stationGroups);
                    const agg = getLineReportAggregates(areaStudies);
                    const { lineTactSec, balancePct, customerTaktSec, bottleneck, rows } = agg;
                    if (rows.length === 0) {
                        summaryEl.textContent = `${areaStudies.length} ${areaStudies.length === 1 ? 'study' : 'studies'} in ${area} — save element observations to populate WACT.`;
                    } else {
                        const pills = [
                            `<span class="line-metric-pill"><strong>Line TACT:</strong> ${lineTactSec}s</span>`,
                            `<span class="line-metric-pill"><strong>Stations:</strong> ${stationKeys.length}</span>`,
                            `<span class="line-metric-pill"><strong>Studies:</strong> ${areaStudies.length}</span>`,
                            balancePct !== null ? `<span class="line-metric-pill"><strong>Balance:</strong> ${balancePct}%</span>` : '',
                            customerTaktSec ? `<span class="line-metric-pill"><strong>Customer Takt:</strong> ${customerTaktSec}s</span>` : '',
                            bottleneck ? `<span class="line-metric-pill"><strong>Bottleneck:</strong> ${getStationLabel(bottleneck.study)} — ${bottleneck.study.studyName}</span>` : ''
                        ].filter(Boolean).join('');
                        summaryEl.innerHTML = `<div class="mb-1.5">${areaStudies.length} ${areaStudies.length === 1 ? 'study' : 'studies'} across ${stationKeys.length} station${stationKeys.length === 1 ? '' : 's'} in <strong>${area}</strong>. Line TACT = slowest WACT (bottleneck).</div><div>${pills}</div>`;
                    }
                }
            }

            const areasToRender = isMulti ? selectedAreas : [selectedAreas[0]];
            let hasChartData = false;

            areasToRender.forEach((area, areaIdx) => {
                const areaStudies = getLineReportStudies(area);
                const stationGroups = groupStudiesByStation(areaStudies);
                const stationKeys = getLineReportStationKeys(stationGroups);
                const agg = getLineReportAggregates(areaStudies);
                const { rows, lineTactSec, customerTaktSec } = agg;

                if (rows.length === 0) return;
                hasChartData = true;

                if (areaIdx === 0) {
                    const legend = document.createElement('div');
                    legend.className = 'line-chart-legend';
                    legend.innerHTML = `
                        <span><span class="legend-swatch" style="background:var(--accent-color)"></span> Study WACT</span>
                        <span><span class="legend-swatch" style="background:var(--accent-color);filter:brightness(0.82)"></span> Line bottleneck</span>
                        ${customerTaktSec || combinedAgg.customerTaktSec ? '<span><span class="legend-swatch" style="background:#ef4444"></span> Customer Takt</span>' : ''}
                    `;
                    chartEl.appendChild(legend);
                }

                if (isMulti) {
                    const areaHeader = document.createElement('div');
                    areaHeader.className = 'line-area-header';
                    areaHeader.textContent = `${area} — Line TACT ${lineTactSec}s · ${areaStudies.length} ${areaStudies.length === 1 ? 'study' : 'studies'}`;
                    chartEl.appendChild(areaHeader);
                }

                const maxScale = isMulti ? globalMaxScale : Math.max(lineTactSec, customerTaktSec || 0) * 1.05 || 1;
                appendLineReportChartBars(chartEl, areaStudies, stationGroups, stationKeys, agg, maxScale);
            });

            if (!hasChartData) {
                chartEl.innerHTML = '<div class="text-zinc-500 text-sm py-4 text-center">Studies exist but no WACT data yet.</div>';
            }

            const table = document.createElement('table');
            table.className = 'w-full text-xs sm:text-sm';
            table.innerHTML = `
                <thead class="text-zinc-400 border-b border-zinc-800">
                    <tr>
                        ${isMulti ? '<th class="text-left py-2 px-3">Area</th>' : ''}
                        <th class="text-left py-2 px-3">Study</th>
                        <th class="text-right py-2 px-3">Elements</th>
                        <th class="text-right py-2 px-3">WACT (s)</th>
                        <th class="text-right py-2 px-3">Takt (s)</th>
                        <th class="text-right py-2 px-3">Headroom</th>
                        <th class="text-right py-2 px-3"><span class="inline-flex items-center justify-end gap-0.5">%VA ${renderVaInfoButton('pctVa', 'What is %VA?')}</span></th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-zinc-800"></tbody>
            `;
            const tbody = table.querySelector('tbody');

            areasToRender.forEach(area => {
                const areaStudies = getLineReportStudies(area);
                if (areaStudies.length === 0) return;
                const stationGroups = groupStudiesByStation(areaStudies);
                const stationKeys = getLineReportStationKeys(stationGroups);

                if (isMulti) {
                    const areaTr = document.createElement('tr');
                    areaTr.className = 'bg-zinc-950';
                    const agg = getLineReportAggregates(areaStudies);
                    areaTr.innerHTML = `
                        <td colspan="7" class="py-2 px-3 font-bold text-zinc-200 tracking-wide">
                            ${area}
                            <span class="text-zinc-500 font-normal text-xs ml-2">Line TACT ${agg.lineTactSec > 0 ? agg.lineTactSec + 's' : '—'}</span>
                        </td>
                    `;
                    tbody.appendChild(areaTr);
                }

                appendLineReportStudyTable(tbody, areaStudies, stationGroups, stationKeys, isMulti);
            });

            tableEl.innerHTML = '';
            tableEl.appendChild(table);
        }

        function getLineReportAggregates(areaStudies) {
            const rows = areaStudies.map(study => ({ study, ...getStudyMetrics(study) })).filter(r => r.wactSec > 0);
            const wactValues = rows.map(r => r.wactSec);
            const lineTactSec = wactValues.length ? Math.max(...wactValues) : 0;
            const minWactSec = wactValues.length ? Math.min(...wactValues) : 0;
            const balancePct = lineTactSec > 0 ? Math.round((minWactSec / lineTactSec) * 100) : null;
            const taktValues = rows.map(r => r.taktSec).filter(t => t > 0);
            const customerTaktSec = taktValues.length ? Math.round(taktValues.reduce((a, b) => a + b, 0) / taktValues.length) : null;
            const bottleneck = rows.length ? rows.reduce((a, b) => (a.wactSec >= b.wactSec ? a : b)) : null;
            return { rows, lineTactSec, minWactSec, balancePct, customerTaktSec, bottleneck };
        }

        function exportLineReportCSV() {
            const selectedAreas = lineReportSelectedAreas.filter(a => areas.includes(a));
            if (selectedAreas.length === 0) {
                showToast('Select at least one area to export.', 'warn');
                return;
            }
            const allStudies = getLineReportStudiesForAreas(selectedAreas);
            if (allStudies.length === 0) {
                showToast('No studies to export for the selected area(s).', 'warn');
                return;
            }

            const exportedAt = new Date().toISOString();
            const areaLabel = selectedAreas.join(' + ');
            const combinedAgg = getLineReportAggregates(allStudies);
            let csv = `TimeTrack Line Summary Report\n`;
            csv += `Exported,${exportedAt}\n`;
            csv += `Areas / Lines,"${areaLabel.replace(/"/g, '""')}"\n`;
            csv += `Area Count,${selectedAreas.length}\n`;
            csv += `Station Studies,${allStudies.length}\n`;
            if (selectedAreas.length > 1) {
                csv += `Cross-area Line TACT (sec),${combinedAgg.lineTactSec || ''}\n`;
                csv += `Cross-area Balance (%),${combinedAgg.balancePct !== null ? combinedAgg.balancePct : ''}\n`;
                selectedAreas.forEach(area => {
                    const areaStudies = getLineReportStudies(area);
                    const agg = getLineReportAggregates(areaStudies);
                    csv += `Per-area Summary,"${area}",Studies=${areaStudies.length},Line TACT=${agg.lineTactSec || ''},Balance=${agg.balancePct !== null ? agg.balancePct : ''}\n`;
                });
            } else {
                const agg = getLineReportAggregates(allStudies);
                csv += `Distinct Stations,${Object.keys(groupStudiesByStation(allStudies)).length}\n`;
                csv += `Line TACT (sec),${agg.lineTactSec || ''}\n`;
                csv += `Line Balance (%),${agg.balancePct !== null ? agg.balancePct : ''}\n`;
                csv += `Customer Takt (sec),${agg.customerTaktSec || ''}\n`;
                csv += `Bottleneck Station,"${(agg.bottleneck ? getStationLabel(agg.bottleneck.study) + ' — ' + agg.bottleneck.study.studyName : '').replace(/"/g, '""')}"\n`;
            }
            csv += `\n`;
            csv += 'Area,Station,Study Name,Elements,WACT (sec),Takt (sec),Headroom (%),Pct VA,WACT VA (ms),WACT NNVA (ms),WACT Waste (ms),Allowance (%),Date,Created By,Workflow\n';

            selectedAreas.forEach(area => {
                const areaStudies = getLineReportStudies(area);
                const stationGroups = groupStudiesByStation(areaStudies);
                Object.keys(stationGroups).sort().forEach(stationKey => {
                    stationGroups[stationKey].forEach(study => {
                        const m = getStudyMetrics(study);
                        const name = `"${(study.studyName || '').replace(/"/g, '""')}"`;
                        const station = `"${stationKey.replace(/"/g, '""')}"`;
                        const va = study.metrics?.pctVa != null
                            ? study.metrics
                            : computeStudyVaBreakdown(study, study.allowancePct || 12);
                        const row = [
                            area,
                            station,
                            name,
                            study.laps?.length || 0,
                            m.wactSec > 0 ? m.wactSec : '',
                            m.taktSec || '',
                            m.headroomPct !== null ? m.headroomPct : '',
                            va.pctVa != null ? va.pctVa : '',
                            va.vaMs || '',
                            va.nnvaMs || '',
                            va.wasteMs || '',
                            study.allowancePct || 12,
                            study.date || '',
                            `"${(study.createdBy || '').replace(/"/g, '""')}"`,
                            study.workflowMode || 'elements'
                        ];
                        csv += row.join(',') + '\n';
                    });
                });
            });

            const blob = new Blob([csv], { type: 'text/csv' });
            const a = document.createElement('a');
            const fileAreas = selectedAreas.length === 1 ? selectedAreas[0] : 'MultiArea';
            a.href = URL.createObjectURL(blob);
            a.download = `TimeTrack_LineSummary_${fileAreas}_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
        }

        function applyORResultUI(resultEl, interpretEl, orPct) {
            if (!resultEl) return;
            if (orPct == null || !Number.isFinite(orPct)) {
                resultEl.textContent = '—';
                resultEl.className = 'font-mono text-5xl font-semibold text-amber-400 mt-1';
                if (interpretEl) interpretEl.textContent = '';
                return;
            }
            resultEl.textContent = Math.round(orPct).toLocaleString() + '%';
            if (!interpretEl) return;
            if (orPct >= 100) {
                interpretEl.textContent = 'At or above target — team met or beat the expected output for this period.';
                resultEl.className = 'font-mono text-5xl font-semibold text-emerald-400 mt-1';
            } else if (orPct >= 85) {
                interpretEl.textContent = 'Slightly below target — small gap; check barriers before changing headcount.';
                resultEl.className = 'font-mono text-5xl font-semibold text-amber-400 mt-1';
            } else {
                interpretEl.textContent = 'Below target — review staffing, training, demand, or process barriers.';
                resultEl.className = 'font-mono text-5xl font-semibold text-red-400 mt-1';
            }
        }

        function calculateORRate() {
            const expectedEl = document.getElementById('or-expected-output');
            const actualEl = document.getElementById('or-actual-output');
            const resultEl = document.getElementById('or-rate-result');
            const interpretEl = document.getElementById('or-rate-interpretation');
            const expectedDisplay = document.getElementById('or-expected-output-display');
            const actualDisplay = document.getElementById('or-actual-output-display');
            const formulaEl = document.getElementById('or-rate-formula');
            if (!resultEl) return;

            const expected = parseFloat(expectedEl?.value);
            const actualRaw = actualEl?.value;
            const hasActual = actualRaw !== '' && actualRaw != null && Number.isFinite(parseFloat(actualRaw));
            const actual = hasActual ? parseFloat(actualRaw) : NaN;

            if (!(expected > 0)) {
                applyORResultUI(resultEl, interpretEl, null);
                if (expectedDisplay) expectedDisplay.textContent = '—';
                if (actualDisplay) actualDisplay.textContent = hasActual ? actual.toLocaleString() + ' units' : '—';
                if (formulaEl) formulaEl.textContent = 'Enter or fill target / expected output above.';
                return;
            }

            if (expectedDisplay) expectedDisplay.textContent = Math.round(expected).toLocaleString() + ' units';
            if (actualDisplay) actualDisplay.textContent = hasActual ? actual.toLocaleString() + ' units' : '—';

            if (!hasActual) {
                applyORResultUI(resultEl, interpretEl, null);
                if (formulaEl) formulaEl.textContent = `Target ${Math.round(expected).toLocaleString()} units — enter actual output to compute OR%.`;
                return;
            }

            const orPct = (actual / expected) * 100;
            applyORResultUI(resultEl, interpretEl, orPct);
            if (formulaEl) {
                formulaEl.textContent = `OR% = ${actual.toLocaleString()} ÷ ${Math.round(expected).toLocaleString()} × 100`;
            }
        }

        // ---------- Element observation modal ----------
        function resetModalTimerToZero() {
            if (modalInterval) { clearInterval(modalInterval); modalInterval = null; }
            modalRunning = false;
            modalElapsed = 0;
            const disp = document.getElementById('modal-timer-display');
            if (disp) disp.textContent = '00:00.00';
            const btnText = document.getElementById('modal-start-pause-text');
            if (btnText) btnText.textContent = 'START';
            const icon = document.getElementById('modal-play-icon');
            if (icon) { icon.classList.add('fa-play'); icon.classList.remove('fa-pause'); }
        }

        function toggleLapStdWorkRow(index) {
            const row = document.getElementById(`lap-stdwork-row-${index}`);
            if (row) row.classList.toggle('hidden');
        }

        function updateLapStdWorkField(index, field, value) {
            if (isReadOnlyMode() || !laps[index]) return;
            if (field !== 'keyPoints' && field !== 'reasonsWhy') return;
            laps[index][field] = value;
            saveToStorage();
        }

        function updateLapPartNumber(index, value) {
            if (isReadOnlyMode() || !laps[index]) return;
            laps[index].partNumber = String(value || '').trim();
            saveToStorage();
        }

        function syncModalPartNumberFields() {
            const row = document.getElementById('modal-part-row');
            const input = document.getElementById('modal-element-part');
            const label = document.getElementById('modal-element-part-label');
            const isLap = modalLapIndex != null && laps[modalLapIndex];
            if (row) row.classList.toggle('hidden', !isLap);
            if (!isLap) {
                if (label) label.classList.add('hidden');
                return;
            }
            const lap = laps[modalLapIndex];
            const pn = getLapPartNumber(lap);
            if (input) {
                input.value = pn;
                input.disabled = isReadOnlyMode();
            }
            if (label) {
                if (pn) {
                    label.textContent = `part: ${pn}`;
                    label.classList.remove('hidden');
                } else {
                    label.textContent = '';
                    label.classList.add('hidden');
                }
            }
        }

        function onModalPartNumberChange() {
            if (isReadOnlyMode() || modalLapIndex == null || !laps[modalLapIndex]) return;
            const input = document.getElementById('modal-element-part');
            laps[modalLapIndex].partNumber = (input?.value || '').trim();
            const label = document.getElementById('modal-element-part-label');
            const pn = getLapPartNumber(laps[modalLapIndex]);
            if (label) {
                if (pn) {
                    label.textContent = `part: ${pn}`;
                    label.classList.remove('hidden');
                } else {
                    label.textContent = '';
                    label.classList.add('hidden');
                }
            }
            saveToStorage();
        }

        function setLapVaCategory(index, value) {
            if (isReadOnlyMode() || !laps[index]) return;
            laps[index].vaCategory = normalizeVaCategory(value);
            renderLaps();
            saveToStorage();
        }

        function startVoiceToField(inputId) {
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SR) {
                showToast('Voice input not supported on this device', 'warn');
                return;
            }
            const input = document.getElementById(inputId);
            if (!input || input.disabled || input.readOnly) return;
            const rec = new SR();
            rec.continuous = false;
            rec.interimResults = false;
            rec.lang = 'en-US';
            rec.onresult = (e) => {
                const text = e.results[0][0].transcript;
                input.value = input.value ? `${input.value} ${text}` : text;
                input.dispatchEvent(new Event('change'));
            };
            rec.onerror = () => showToast('Voice capture failed — type instead', 'warn');
            try {
                rec.start();
                showToast('Listening… speak now', 'success');
            } catch (err) {
                showToast('Voice input unavailable', 'warn');
            }
        }

        function toggleModalStdWorkSection() {
            const body = document.getElementById('modal-stdwork-body');
            const icon = document.getElementById('modal-stdwork-chevron');
            if (!body) return;
            body.classList.toggle('hidden');
            if (icon) {
                icon.classList.toggle('fa-chevron-down', body.classList.contains('hidden'));
                icon.classList.toggle('fa-chevron-up', !body.classList.contains('hidden'));
            }
        }

        function renderModalGoalFields() {
            const row = document.getElementById('modal-goal-row');
            const goalInput = document.getElementById('modal-element-goal');
            const lap = modalLapIndex != null ? laps[modalLapIndex] : null;
            if (!row) return;
            const show = lap && isRegularElement(lap);
            row.classList.toggle('hidden', !show);
            if (!show || !goalInput) return;
            const readOnly = isReadOnlyMode();
            goalInput.value = lap.goalSec != null ? lap.goalSec : '';
            goalInput.disabled = readOnly;
            goalInput.classList.toggle('opacity-60', readOnly);
            renderModalGoalStatus();
        }

        function renderModalGoalStatus() {
            const statusEl = document.getElementById('modal-goal-status');
            const lap = modalLapIndex != null ? laps[modalLapIndex] : null;
            if (!statusEl || !lap) return;
            const gs = getLapGoalStatus(lap, getAllowance());
            if (!gs) {
                statusEl.textContent = 'Set a target to track improvement during timing.';
                statusEl.className = 'text-xs mt-2 text-zinc-500';
                return;
            }
            if (gs.state === 'pending') {
                statusEl.textContent = `Goal: ≤ ${gs.goalSec}s — record observations to compare.`;
                statusEl.className = 'text-xs mt-2 text-zinc-400';
            } else if (gs.state === 'met') {
                statusEl.textContent = `On target — ${gs.actualSec}s vs goal ≤ ${gs.goalSec}s`;
                statusEl.className = 'text-xs mt-2 text-emerald-400';
            } else {
                statusEl.textContent = `Above goal — ${gs.actualSec}s vs ≤ ${gs.goalSec}s`;
                statusEl.className = 'text-xs mt-2 text-red-400';
            }
        }

        function onModalGoalChange() {
            if (isReadOnlyMode() || modalLapIndex == null || !laps[modalLapIndex]) return;
            const v = parseFloat(document.getElementById('modal-element-goal')?.value);
            laps[modalLapIndex].goalSec = v > 0 ? v : null;
            saveToStorage();
            renderModalGoalStatus();
            renderLaps();
            updateStats();
        }

        function renderModalStdWorkFields() {
            const section = document.getElementById('modal-stdwork-section');
            const lap = modalLapIndex != null ? laps[modalLapIndex] : null;
            if (!section) return;
            const show = lap && isRegularElement(lap);
            section.classList.toggle('hidden', !show);
            if (!show) return;

            const readOnly = isReadOnlyMode();
            const vaCat = normalizeVaCategory(lap.vaCategory);
            const vaSel = document.getElementById('modal-va-category');
            if (vaSel) {
                vaSel.value = vaCat;
                vaSel.disabled = readOnly;
            }
            const kp = document.getElementById('modal-key-points');
            const rw = document.getElementById('modal-reasons-why');
            if (kp) {
                kp.value = lap.keyPoints || '';
                kp.disabled = readOnly;
                kp.readOnly = readOnly;
            }
            if (rw) {
                rw.value = lap.reasonsWhy || '';
                rw.disabled = readOnly;
                rw.readOnly = readOnly;
            }
            document.querySelectorAll('.modal-voice-btn').forEach(btn => {
                btn.classList.toggle('hidden', readOnly);
            });
        }

        function syncModalReadOnlyState() {
            const readOnly = isReadOnlyMode();
            const timerBlock = document.getElementById('modal-timer-controls');
            const howTo = document.getElementById('modal-how-to-use');
            if (timerBlock) timerBlock.classList.toggle('hidden', readOnly);
            if (howTo) howTo.classList.toggle('hidden', readOnly);
            const subtitleEl = document.getElementById('modal-element-subtitle');
            if (subtitleEl && modalLapIndex != null) {
                subtitleEl.textContent = readOnly ? 'STANDARD WORK — VIEW ONLY' : 'ELEMENTAL TIME STUDY';
            }
            renderModalStdWorkFields();
            renderModalGoalFields();
        }

        function onModalStdWorkFieldChange(field, value) {
            if (isReadOnlyMode() || modalLapIndex == null || !laps[modalLapIndex]) return;
            if (field === 'vaCategory') {
                laps[modalLapIndex].vaCategory = normalizeVaCategory(value);
            } else if (field === 'keyPoints' || field === 'reasonsWhy') {
                laps[modalLapIndex][field] = value;
            }
            saveToStorage();
        }

        function openElementalModal(index) {
            modalLapIndex = index;
            modalPeriodicIndex = null;
            const lap = laps[index];
            if (!lap) return;

            const nameEl = document.getElementById('modal-element-name');
            const subtitleEl = document.getElementById('modal-element-subtitle');
            if (nameEl) nameEl.textContent = lap.name || `Element ${lap.number}`;
            if (subtitleEl) subtitleEl.textContent = isReadOnlyMode() ? 'STANDARD WORK — VIEW ONLY' : 'ELEMENTAL TIME STUDY';
            syncModalPartNumberFields();

            resetModalTimerToZero();
            renderModalObservations();
            syncModalReadOnlyState();
            renderModalGoalFields();

            const m = document.getElementById('elemental-modal');
            if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
        }

        function openPeriodicModal(index) {
            if (isReadOnlyMode()) return;
            modalPeriodicIndex = index;
            modalLapIndex = null;
            const item = periodicWorkItems[index];
            if (!item) return;

            const nameEl = document.getElementById('modal-element-name');
            const subtitleEl = document.getElementById('modal-element-subtitle');
            if (nameEl) nameEl.textContent = item.name || 'Periodic Task';
            if (subtitleEl) {
                subtitleEl.textContent = item.itemType === 'changeover'
                    ? 'CHANGE-OVER / TOOL CHANGE TIMING'
                    : 'PERIODIC / NON-REGULAR WORK';
            }

            resetModalTimerToZero();
            renderModalObservations();
            renderModalStdWorkFields();
            syncModalReadOnlyState();
            syncModalPartNumberFields();

            const m = document.getElementById('elemental-modal');
            if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
        }

        function closeElementalModal() {
            if (modalInterval) clearInterval(modalInterval);
            modalPeriodicIndex = null;
            modalLapIndex = null;
            const m = document.getElementById('elemental-modal');
            if (m) { m.classList.remove('flex'); m.classList.add('hidden'); }
            renderLaps();
            renderPeriodicWork();
            saveToStorage();
        }

        function toggleModalTimer() {
            if (isReadOnlyMode()) return;
            const btnText = document.getElementById('modal-start-pause-text');
            const icon = document.getElementById('modal-play-icon');
            if (!btnText || !icon) return;

            if (!modalRunning) {
                modalStart = Date.now() - modalElapsed;
                modalInterval = setInterval(() => {
                    modalElapsed = Date.now() - modalStart;
                    const d = document.getElementById('modal-timer-display');
                    if (d) d.textContent = formatTime(modalElapsed);
                }, 10);
                modalRunning = true;
                btnText.textContent = 'PAUSE';
                icon.classList.remove('fa-play'); icon.classList.add('fa-pause');
            } else {
                clearInterval(modalInterval);
                modalRunning = false;
                btnText.textContent = 'RESUME';
                icon.classList.remove('fa-pause'); icon.classList.add('fa-play');
            }
        }

        function getModalObservationTarget() {
            if (modalPeriodicIndex != null) return periodicWorkItems[modalPeriodicIndex];
            if (modalLapIndex != null) return laps[modalLapIndex];
            return null;
        }

        function recordElementalObservation() {
            if (isReadOnlyMode()) return;
            if (!modalRunning) {
                toggleModalTimer();
                return;
            }
            if (!recordGuardAllows('modal-record-obs-btn')) return;
            const target = getModalObservationTarget();
            if (!target) return;
            if (!target.observations) target.observations = [];
            target.observations.push(modalElapsed);
            renderModalObservations();
            saveToStorage();
            resetModalTimerToZero();
            markRecordGuard('modal-record-obs-btn');
            confirmCaptureFeel(document.getElementById('modal-record-obs-btn'), 'element');
        }

        function renderModalObservations() {
            const target = getModalObservationTarget();
            if (!target) return;

            const stats = calculateStats(target.observations || []);
            const allowance = getAllowance();
            const standard = stats.count > 0 ? getStandardTime(stats.avg, allowance) : 0;

            const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

            setText('modal-obs-count', stats.count);
            setText('modal-avg', stats.count ? formatTime(stats.avg) : '—');
            setText('modal-stddev', stats.count ? formatTime(stats.std) : '—');
            setText('modal-minmax', stats.count ? `${formatTime(stats.min)} / ${formatTime(stats.max)}` : '— / —');

            const stdRow = document.getElementById('modal-standard-row');
            const stdTimeEl = document.getElementById('modal-standard-time');
            if (stdRow && stdTimeEl) {
                if (stats.count > 0) {
                    stdRow.classList.remove('hidden');
                    stdTimeEl.textContent = formatTime(standard) + ` (+${allowance}%)`;
                } else {
                    stdRow.classList.add('hidden');
                }
            }

            const list = document.getElementById('modal-obs-list');
            if (!list) return;
            list.innerHTML = '';

            if (!target.observations || target.observations.length === 0) {
                list.innerHTML = `<div class="px-3 py-4 text-xs text-zinc-500">No observations. Start the timer and tap RECORD.</div>`;
                renderModalGoalStatus();
                return;
            }

            const readOnly = isReadOnlyMode();
            target.observations.forEach((obs, idx) => {
                const row = document.createElement('div');
                row.className = 'flex justify-between px-3 py-1 text-sm hover:bg-zinc-900 rounded items-center';
                const deleteBtn = readOnly ? '' :
                    `<button onclick="deleteModalObs(${idx}); event.stopImmediatePropagation()" class="inline-flex items-center justify-center text-red-400 hover:text-red-500 px-2 min-h-[44px] min-w-[44px]" aria-label="Delete observation">×</button>`;
                row.innerHTML = `
                    <span>#${idx+1} — <span class="font-semibold">${formatTime(obs)}</span></span>
                    ${deleteBtn}
                `;
                list.appendChild(row);
            });
            renderModalGoalStatus();
        }

        function deleteModalObs(idx) {
            if (isReadOnlyMode()) return;
            const target = getModalObservationTarget();
            if (!target || !target.observations) return;
            target.observations.splice(idx, 1);
            renderModalObservations();
            saveToStorage();
        }

        // ---------- Copy / import template ----------
        function getProcessBlockPrefix(processLabel) {
            const label = (processLabel || '').trim();
            return label ? `[${label}] ` : '';
        }

        function isProcessBlockElementName(name) {
            return /^\[[^\]]+\]\s/.test(name || '');
        }

        function buildTemplateLapsFromSource(source, processLabel = null) {
            if (!source?.laps?.length) return [];
            const prefix = processLabel ? getProcessBlockPrefix(processLabel) : '';
            return source.laps.map((lap, i) => {
                let baseName = lap.name || `Element ${i + 1}`;
                if (prefix) baseName = baseName.replace(/^\[[^\]]+\]\s*/, '');
                return normalizeLapFields({
                    number: i + 1,
                    name: prefix ? prefix + baseName : baseName,
                    split: 0,
                    observations: [],
                    workType: lap.workType || 'regular',
                    keyPoints: lap.keyPoints || '',
                    reasonsWhy: lap.reasonsWhy || '',
                    vaCategory: lap.vaCategory || 'value-added',
                    partNumber: getLapPartNumber(lap)
                });
            });
        }

        function renumberLaps() {
            laps = laps.map((lap, i) => ({ ...lap, number: i + 1 }));
        }

        function resetTimerAfterTemplateReplace() {
            cycleTimes = [];
            elapsedTime = 0;
            isRunning = false;
            if (timerInterval) clearInterval(timerInterval);

            const t = document.getElementById('timer-display');
            const tot = document.getElementById('total-time');
            if (t) t.textContent = '00:00.00';
            if (tot) tot.textContent = '00:00.00';

            const spBtn = document.getElementById('start-pause-btn');
            const spText = document.getElementById('start-pause-text');
            if (spBtn) { spBtn.classList.remove('bg-red-600'); spBtn.classList.add('bg-emerald-600'); }
            if (spText) spText.textContent = 'START';
        }

        function openCopyTemplateModal() {
            if (isReadOnlyMode() || workflowMode !== 'elements') return;
            const modal = document.getElementById('copy-template-modal');
            const list = document.getElementById('template-studies-list');
            if (!modal || !list) return;
            list.innerHTML = '';

            const currentArea = document.getElementById('area-select')?.value;
            let candidates = studies.filter(s => s.workflowMode === 'elements' && s.laps && s.laps.length > 0);

            if (currentArea) {
                const same = candidates.filter(s => s.area === currentArea);
                const other = candidates.filter(s => s.area !== currentArea);
                candidates = [...same, ...other];
            }

            if (candidates.length === 0) {
                list.innerHTML = `<div class="text-zinc-500 text-sm py-4">No previous element studies to copy from.</div>`;
            } else {
                candidates.slice(0, 12).forEach(study => {
                    const div = document.createElement('div');
                    div.className = 'bg-zinc-950 border border-zinc-700 rounded-2xl px-4 py-3 flex justify-between items-center gap-3';
                    div.innerHTML = `
                        <div class="min-w-0 flex-1">
                            <div class="font-semibold">${study.studyName}</div>
                            <div class="text-xs text-zinc-400">${study.area} • ${study.laps.length} elements • ${study.date || ''}</div>
                        </div>
                        <div class="flex flex-col gap-1.5 shrink-0">
                            <button type="button" class="template-replace-btn px-3 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-semibold min-h-[44px]">Replace</button>
                            <button type="button" class="template-block-btn px-3 py-2 bg-violet-900 hover:bg-violet-800 text-violet-100 rounded-xl text-xs font-semibold min-h-[44px]">Add block</button>
                        </div>
                    `;
                    div.querySelector('.template-replace-btn').onclick = (e) => {
                        e.stopPropagation();
                        copyElementsFromStudy(study.id);
                        closeCopyTemplateModal();
                    };
                    div.querySelector('.template-block-btn').onclick = (e) => {
                        e.stopPropagation();
                        const label = prompt('Process block label:', study.studyName || 'Process');
                        if (label === null) return;
                        importStudyAsProcessBlock(study.id, label.trim() || study.studyName);
                        closeCopyTemplateModal();
                    };
                    list.appendChild(div);
                });
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeCopyTemplateModal() {
            const modal = document.getElementById('copy-template-modal');
            if (modal) { modal.classList.remove('flex'); modal.classList.add('hidden'); }
        }

        function copyElementsFromStudy(studyId) {
            const source = studies.find(s => s.id === studyId);
            if (!source || !source.laps || source.laps.length === 0) return;

            if (!confirm(`Replace current elements with ${source.laps.length} names from "${source.studyName}"?\n(Times & observations will NOT be copied.)`)) return;

            laps = buildTemplateLapsFromSource(source);
            resetTimerAfterTemplateReplace();
            setWorkflowMode('elements');
            renderLaps();
            saveToStorage();
        }

        function importStudyAsProcessBlock(studyId, processLabel) {
            if (isReadOnlyMode() || workflowMode !== 'elements') return;
            const source = studies.find(s => s.id === studyId);
            if (!source || !source.laps || source.laps.length === 0) return;

            const label = (processLabel || source.studyName || 'Process').trim();
            const prefix = getProcessBlockPrefix(label);
            const dupCount = laps.filter(l => (l.name || '').startsWith(prefix)).length;
            if (dupCount > 0 && !confirm(`Process block "${label}" may already be imported (${dupCount} matching elements).\nImport again anyway?`)) return;

            if (!confirm(`Add ${source.laps.length} element names from "${source.studyName}" as process block "${label}"?\n(Append only — observations and times will NOT be copied.)`)) return;

            const blockLaps = buildTemplateLapsFromSource(source, label);
            laps = [...laps, ...blockLaps];
            renumberLaps();
            setWorkflowMode('elements');
            renderLaps();
            saveToStorage();
            refreshTAKT();
        }

        // ---------- Load / Save study ----------
        function loadStudyIntoCapture(id, canEditParam) {
            const study = studies.find(s => s.id === id);
            if (!study) return;

            // Viewing studies is open on the floor; editing requires auth
            if (canEditParam && !currentUser) {
                openLoginPortal({ type: 'open-study', studyId: id, canEdit: true });
                return;
            }

            // Prefer central can('editStudy'); caller intent still respected (view-only if false)
            let canEdit = false;
            if (canEditParam && currentUser) {
                canEdit = can('editStudy', currentUser, study);
            }
            captureSessionReadOnly = !canEdit;

            resetCaptureState();

            const nameEl = document.getElementById('study-name');
            const dateEl = document.getElementById('study-date');
            const areaEl = document.getElementById('area-select');
            const allowEl = document.getElementById('allowance-input');

            captureStudyId = study.id;

            if (nameEl) nameEl.value = study.studyName || '';
            if (dateEl) dateEl.value = study.date || new Date().toISOString().split('T')[0];
            if (areaEl) areaEl.value = study.area || '';

            const stationEl = document.getElementById('station-input');
            if (stationEl) stationEl.value = study.station || '';

            const opEl = document.getElementById('study-observed-operator');
            const partEl = document.getElementById('study-part-number');
            if (opEl) opEl.value = study.observedOperator || '';
            if (partEl) partEl.value = study.partNumber || '';
            setStudyGoalsOnUI(study.goals || {});
            applyTaktFieldsFromStudy(study);

            if (allowEl) allowEl.value = study.allowancePct || 12;

            const shiftEl = document.getElementById('study-shift');
            const shiftCustomEl = document.getElementById('study-shift-custom');
            const shiftWrap = document.getElementById('study-shift-custom-wrap');
            if (shiftEl) shiftEl.value = study.shift || 'Day';
            if (shiftCustomEl) shiftCustomEl.value = study.shiftCustom || '';
            if (shiftWrap) shiftWrap.classList.toggle('hidden', (study.shift || 'Day') !== 'Custom');

            workInstructions = study.workInstructions
                ? JSON.parse(JSON.stringify(study.workInstructions))
                : [];

            laps = study.laps
                ? JSON.parse(JSON.stringify(study.laps)).map(normalizeLapFields)
                : [];
            cycleTimes = study.cycleTimes ? [...study.cycleTimes] : [];
            periodicWorkItems = study.periodicWorkItems
                ? JSON.parse(JSON.stringify(study.periodicWorkItems))
                : [];
            captureChildStudyRefs = normalizeChildStudyRefs(study.childStudyRefs || []);
            syncScadaMappingSectionVisibility();
            syncScadaMappingUI(study);

            const useCycles = (study.workflowMode === 'cycles') || (cycleTimes.length > 0 && laps.length === 0);
            setWorkflowMode(useCycles ? 'cycles' : 'elements');

            elapsedTime = study.totalTime || 0;
            const timerEl = document.getElementById('timer-display');
            const totalEl = document.getElementById('total-time');
            if (timerEl) timerEl.textContent = formatTime(elapsedTime);
            if (totalEl) totalEl.textContent = formatTime(elapsedTime);

            renderLaps();
            renderCycleObservations();
            renderWorkInstructions();
            renderPeriodicWork();

            switchView('capture');

            const banner = document.getElementById('role-warning-banner');
            if (banner) {
                banner.classList.remove('bg-blue-950/60', 'border-blue-800', 'text-blue-300', 'bg-amber-950/60', 'border-amber-800', 'text-amber-300', 'bg-red-950/60', 'border-red-800', 'text-red-300');
                if (!canEdit && currentUser?.role === 'WTL') {
                    banner.classList.remove('hidden');
                    banner.classList.add('bg-amber-950/60', 'border-amber-800', 'text-amber-300');
                    const approveHint = canApproveStudy(currentUser, study)
                        ? ' Approve or reject from Studies list or the Notifications panel.'
                        : '';
                    banner.innerHTML = `<i class="fa-solid fa-clipboard-check mr-2"></i> <strong>WTL REVIEW</strong> — Read-only review mode.${approveHint}`;
                } else if (canEdit && currentUser?.role === 'TMO' && study.lastRejectionReason) {
                    banner.classList.remove('hidden');
                    banner.classList.add('bg-red-950/60', 'border-red-800', 'text-red-300');
                    const safeReason = escapeHtml(study.lastRejectionReason);
                    const safeRejector = escapeHtml(study.rejectedBy || 'WTL');
                    banner.innerHTML = `<i class="fa-solid fa-circle-xmark mr-2"></i> <strong>REJECTED</strong> — Returned by ${safeRejector}. Reason: ${safeReason}. Revise and resubmit when ready.`;
                } else if (!canEdit && currentUser && currentUser.role !== 'ADMIN') {
                    banner.classList.remove('hidden');
                    banner.classList.add('bg-blue-950/60', 'border-blue-800', 'text-blue-300');
                    banner.innerHTML = `<i class="fa-solid fa-lock mr-2"></i> <strong>READ-ONLY</strong> — Editing disabled (different cell).`;
                } else {
                    banner.classList.add('hidden');
                }
            }

            updateWtlReviewActions(study);

            renderLinkedStudiesPanel();
            updateLinkStudiesButtonVisibility();
            syncCaptureMetaReadOnly();
            updateCaptureContextChip();
            updateCaptureHistoryButtonVisibility();

            refreshTAKT();
            calculateTAKT();
            updateOEEPerformanceCard();
            updateStats();
            updateFinalizeElementsUI();
        }

        // ---------- Exports ----------
        function exportKaizenReport() {
            if (laps.length === 0) { showToast('No element data to export.', 'warn'); return; }
            const area = document.getElementById('area-select')?.value || 'Unknown';
            const studyName = document.getElementById('study-name')?.value.trim() || 'Untitled';
            const allowance = getAllowance();

            const vaBreakdown = computeStudyVaBreakdown(laps, allowance);
            const pctVaLabel = vaBreakdown.pctVa != null ? `${vaBreakdown.pctVa}%` : '';
            let csv = 'Element#,Element Name,Part Number,Work Type,VA Category,Key Points,Reasons Why,Observed Low (ms),Observed Avg (ms),Observed High (ms),Standard Time (ms),Std Dev (ms),FLUCT %,Obs Count,Study %VA,Notes\n';
            laps.forEach((lap, idx) => {
                const st = calculateStats(lap.observations || []);
                const stdTime = st.count > 0 ? getStandardTime(st.avg, allowance) : 0;
                const varPct = st.count > 1 && st.avg > 0 ? computeFluctPct(st.min, st.max, st.avg) : 0;
                csv += [
                    lap.number || (idx + 1),
                    `"${(formatElementLabel(lap, idx)).replace(/"/g, '""')}"`,
                    `"${getLapPartNumber(lap).replace(/"/g, '""')}"`,
                    lap.workType || 'regular',
                    isRegularElement(lap) ? getVaCategoryFullLabel(lap.vaCategory) : 'N/A',
                    `"${(lap.keyPoints || '').replace(/"/g, '""')}"`,
                    `"${(lap.reasonsWhy || '').replace(/"/g, '""')}"`,
                    st.min || 0,
                    st.avg || 0,
                    st.max || 0,
                    stdTime,
                    st.std || 0,
                    varPct + '%',
                    st.count,
                    pctVaLabel,
                    st.count > 0 ? 'Review high FLUCT % elements' : 'No data yet'
                ].join(',') + '\n';
            });

            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Kaizen_${area}_${studyName.replace(/[^a-z0-9]/gi,'_')}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }

        function buildHierarchicalStudyExport(study) {
            const refs = normalizeChildStudyRefs(study.childStudyRefs || []);
            const localMs = getStudyLocalWACT(study);
            const totalMs = getStudyWACT(study);
            return {
                exportVersion: APP_VERSION,
                exportFormat: 'hierarchical-v1',
                exportedAt: new Date().toISOString(),
                study: JSON.parse(JSON.stringify(study)),
                rollup: {
                    localWactMs: localMs,
                    linkedWactMs: Math.max(0, totalMs - localMs),
                    totalWactMs: totalMs
                },
                childProcesses: refs.map(ref => {
                    const child = resolveChildStudy(ref.studyId);
                    return {
                        ref: {
                            studyId: ref.studyId,
                            processLabel: ref.processLabel,
                            order: ref.order
                        },
                        study: child ? JSON.parse(JSON.stringify(child)) : null,
                        missing: !child
                    };
                })
            };
        }

        function exportStudyJSON(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            const isComposite = getStudyType(study) === 'composite' && (study.childStudyRefs || []).length > 0;
            const payload = isComposite ? buildHierarchicalStudyExport(study) : study;
            const dataStr = JSON.stringify(payload, null, 2);
            const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
            const link = document.createElement('a');
            const safeName = (study.studyName || 'study').replace(/[^a-z0-9]/gi, '_');
            const prefix = isComposite ? 'TimeTrack_Hierarchical' : APP_NAME;
            link.setAttribute('href', dataUri);
            link.setAttribute('download', `${prefix}_${study.area}_${safeName}.json`);
            link.click();
        }

        function exportStudyCSV(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            const allowance = study.allowancePct || 12;
            const stationCol = `"${(study.station || '').replace(/"/g, '""')}"`;
            const wiCol = study.workInstructions?.length
                ? `"${JSON.stringify(study.workInstructions).replace(/"/g, '""')}"`
                : 'N/A';
            const studyVa = computeStudyVaBreakdown(study, allowance);
            const pctVaCol = studyVa.pctVa != null ? `${studyVa.pctVa}%` : '';
            let csv = 'StudyID,StudyName,Area,Station,Shift,WorkInstructions,Date,CreatedBy,TotalTime_ms,AllowancePct,Mode,Item#,ItemName,PartNumber,WorkType,Time_ms,Time_formatted,ObsCount,Min_ms,Max_ms,Avg_ms,Std_ms,Standard_ms,Standard_formatted,VA_Category,KeyPoints,ReasonsWhy,Study_PctVA\n';

            const sid = study.id;
            const name = `"${(study.studyName||'').replace(/"/g,'""')}"`;
            const shiftCol = `"${getShiftLabel(study).replace(/"/g, '""')}"`;

            if (study.workflowMode === 'cycles' && study.cycleTimes && study.cycleTimes.length) {
                const avg = study.cycleTimes.reduce((a,b)=>a+b,0) / study.cycleTimes.length;
                const stdCycle = Math.round(avg * (1 + allowance / 100));
                study.cycleTimes.forEach((t, i) => {
                    csv += [sid, name, study.area, stationCol, shiftCol, wiCol, study.date||'', study.createdBy, study.totalTime, allowance, 'CYCLES', i+1, `Cycle ${i+1}`, '', 'regular', t, formatTime(t), 1, t, t, t, 0, stdCycle, formatTime(stdCycle), '', '', '', pctVaCol].join(',') + '\n';
                });
                if (study.laps) {
                    study.laps.forEach((lap, i) => {
                        const st = calculateStats(lap.observations || []);
                        if (!st.count) return;
                        const stdT = getStandardTime(st.avg, allowance);
                        csv += [sid, name, study.area, stationCol, shiftCol, wiCol, study.date||'', study.createdBy, study.totalTime, allowance, 'CYCLES_ELEMENT',
                            lap.number || (i+1), `"${formatElementLabel(lap, i).replace(/"/g,'""')}"`, `"${getLapPartNumber(lap).replace(/"/g,'""')}"`, lap.workType || 'regular',
                            lap.split || 0, formatTime(lap.split||0),
                            st.count, st.min||0, st.max||0, st.avg||0, st.std||0, stdT, formatTime(stdT),
                            isRegularElement(lap) ? getVaCategoryFullLabel(lap.vaCategory) : 'N/A',
                            `"${(lap.keyPoints||'').replace(/"/g,'""')}"`,
                            `"${(lap.reasonsWhy||'').replace(/"/g,'""')}"`,
                            pctVaCol].join(',') + '\n';
                    });
                }
            } else if (study.laps) {
                study.laps.forEach((lap, i) => {
                    const st = calculateStats(lap.observations || []);
                    const stdT = st.count ? getStandardTime(st.avg, allowance) : 0;
                    csv += [sid, name, study.area, stationCol, shiftCol, wiCol, study.date||'', study.createdBy, study.totalTime, allowance, 'ELEMENTS',
                        lap.number || (i+1), `"${formatElementLabel(lap, i).replace(/"/g,'""')}"`, `"${getLapPartNumber(lap).replace(/"/g,'""')}"`, lap.workType || 'regular',
                        lap.split || 0, formatTime(lap.split||0),
                        st.count, st.min||0, st.max||0, st.avg||0, st.std||0, stdT, formatTime(stdT),
                        isRegularElement(lap) ? getVaCategoryFullLabel(lap.vaCategory) : 'N/A',
                        `"${(lap.keyPoints||'').replace(/"/g,'""')}"`,
                        `"${(lap.reasonsWhy||'').replace(/"/g,'""')}"`,
                        pctVaCol].join(',') + '\n';
                });
            }

            const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `TimeTrack_${study.area}_study.csv`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
        }

        function buildDeviceBackupPayload() {
            return {
                schema: BACKUP_SCHEMA,
                app: APP_NAME,
                appVersion: APP_VERSION,
                exportedAt: new Date().toISOString(),
                exportedBy: currentUser ? {
                    name: currentUser.name || '',
                    role: currentUser.role || '',
                    assignedCell: currentUser.assignedCell || null
                } : null,
                note: 'Full device backup for TimeTrack. Restore with Import → Merge (safe) or Replace (wipe this browser first). App updates do not erase local data, but keep a backup before clearing cache or switching devices.',
                studyCount: studies.length,
                deletedCount: (deletedStudies || []).length,
                areaCount: (areas || []).length,
                studies: JSON.parse(JSON.stringify(studies)),
                deletedStudies: JSON.parse(JSON.stringify(deletedStudies || [])),
                areas: JSON.parse(JSON.stringify(areas || [])),
                users: JSON.parse(JSON.stringify(users || [])),
                notifications: JSON.parse(JSON.stringify(notifications || [])),
                notificationSettings: JSON.parse(JSON.stringify(notificationSettings || {})),
                notificationPrefsByUser: JSON.parse(JSON.stringify(notificationPrefsByUser || {})),
                integrationSettings: JSON.parse(JSON.stringify(integrationSettings || {})),
                companyBranding: JSON.parse(JSON.stringify(companyBranding || { companyName: '', logoBase64: null })),
                densityMode: densityMode || 'comfortable',
                securitySettings: {
                    pinEnabled: !!(securitySettings && securitySettings.pinEnabled),
                    rolePins: { ADMIN: '***', WTL: '***', TMO: '***' },
                    note: 'Role PINs are not exported. Re-set PINs in Admin Settings after restore if needed.'
                }
            };
        }

        function downloadJsonFile(payload, filename) {
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
        }

        /** Full device backup — available to any signed-in role (read this browser's data). */
        function exportDeviceBackup() {
            if (!currentUser) {
                showToast('Sign in to export a backup of this device.', 'warn');
                return;
            }
            const data = buildDeviceBackupPayload();
            const stamp = new Date().toISOString().slice(0, 10);
            downloadJsonFile(data, `TimeTrack_Backup_${stamp}.json`);
            showToast(`Backup downloaded · ${data.studyCount} study(ies)`, 'success');
            updateBackupStatusLine();
        }

        /** @deprecated name kept for existing onclick handlers */
        function exportAllStudiesJSON() {
            exportDeviceBackup();
        }

        function updateBackupStatusLine() {
            const el = document.getElementById('backup-status-line');
            if (!el) return;
            el.textContent = `This device: ${studies.length} studies · ${areas.length} areas · app v${APP_VERSION} · schema ${BACKUP_SCHEMA}`;
        }

        function openDataBackupPanel() {
            if (!currentUser || currentUser.role !== 'ADMIN') {
                exportDeviceBackup();
                return;
            }
            showGlobalSettings();
            setTimeout(() => {
                const section = document.getElementById('admin-backup-restore-section');
                if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
                updateBackupStatusLine();
            }, 80);
        }

        function triggerImportAllStudiesJSON() {
            if (!currentUser || currentUser.role !== 'ADMIN') {
                showToast('Only ADMIN can import a backup on this device.', 'warn');
                return;
            }
            const input = document.getElementById('import-json-input');
            if (!input) return;
            input.value = '';
            input.click();
        }

        function validateImportPayload(data) {
            const errors = [];
            if (!data || typeof data !== 'object') errors.push('File is not a valid JSON object.');
            // Accept TimeTrackBackup.v1, legacy export-all, or a plain studies array file
            let studiesArr = null;
            if (Array.isArray(data)) {
                studiesArr = data;
            } else if (Array.isArray(data.studies)) {
                studiesArr = data.studies;
            }
            if (!studiesArr) errors.push('Missing studies array (need a TimeTrack backup or export JSON).');
            if (data && !Array.isArray(data) && data.areas && !Array.isArray(data.areas)) errors.push('areas must be an array.');
            if (data && !Array.isArray(data) && data.users && !Array.isArray(data.users)) errors.push('users must be an array.');
            if (data && !Array.isArray(data) && data.deletedStudies && !Array.isArray(data.deletedStudies)) errors.push('deletedStudies must be an array.');
            return { ok: errors.length === 0, errors, studiesArr: studiesArr || [] };
        }

        function mergeStudiesById(imported) {
            const map = new Map(studies.map(s => [s.id, s]));
            imported.forEach(s => {
                if (!s || s.id == null) return;
                const existing = map.get(s.id);
                if (!existing) {
                    map.set(s.id, normalizeStudyComposition({ ...s, status: s.status || 'draft' }));
                    return;
                }
                const existingTs = new Date(existing.lastModified || existing.date || 0).getTime();
                const incomingTs = new Date(s.lastModified || s.date || 0).getTime();
                if (incomingTs >= existingTs) {
                    map.set(s.id, normalizeStudyComposition({ ...existing, ...s, status: s.status || existing.status || 'draft' }));
                }
            });
            studies = [...map.values()];
        }

        function closeBackupImportModal() {
            pendingBackupImport = null;
            const modal = document.getElementById('backup-import-modal');
            if (!modal) return;
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }

        function openBackupImportModal(data, studyCount, metaLine) {
            pendingBackupImport = data;
            const summary = document.getElementById('backup-import-summary');
            if (summary) {
                summary.textContent = metaLine || `${studyCount} studies ready to import. Choose Merge (safe) or Replace (destructive).`;
            }
            const modal = document.getElementById('backup-import-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function applyBackupImport(data, mode) {
            const validation = validateImportPayload(data);
            const list = validation.studiesArr;
            if (mode === 'replace') {
                studies = list.map(s => normalizeStudyComposition({ ...s, status: s.status || 'draft' }));
            } else {
                mergeStudiesById(list);
            }
            if (!Array.isArray(data)) {
                if (Array.isArray(data.deletedStudies)) deletedStudies = data.deletedStudies;
                if (Array.isArray(data.areas) && data.areas.length) areas = data.areas;
                if (Array.isArray(data.users) && data.users.length) users = data.users;
                if (Array.isArray(data.notifications)) notifications = data.notifications;
                if (data.notificationSettings) {
                    notificationSettings = {
                        draftReminderDays: Math.max(1, parseInt(data.notificationSettings.draftReminderDays, 10) || DRAFT_REMINDER_DAYS),
                        wtlApprovalNudgeDays: Math.max(1, parseInt(data.notificationSettings.wtlApprovalNudgeDays, 10) || 3),
                        wtlStaleSubmittedDays: Math.max(1, parseInt(data.notificationSettings.wtlStaleSubmittedDays, 10) || 7)
                    };
                    saveNotificationSettings();
                }
                if (data.notificationPrefsByUser && typeof data.notificationPrefsByUser === 'object') {
                    notificationPrefsByUser = data.notificationPrefsByUser;
                    saveNotificationPrefs();
                }
                if (data.integrationSettings && typeof data.integrationSettings === 'object') {
                    integrationSettings = {
                        mode: data.integrationSettings.mode === 'ignition-ready' ? 'ignition-ready' : 'standalone',
                        plantId: String(data.integrationSettings.plantId || '').trim(),
                        autoHandoffOnApprove: !!data.integrationSettings.autoHandoffOnApprove
                    };
                    saveIntegrationSettings();
                }
                if (data.companyBranding && typeof data.companyBranding === 'object') {
                    companyBranding = normalizeCompanyBranding(data.companyBranding);
                    persistCompanyBranding();
                }
                if (data.densityMode === 'compact' || data.densityMode === 'comfortable') {
                    densityMode = data.densityMode;
                }
            }
            pruneOldNotifications();
            saveToStorage();
            renderStudiesList();
            syncNotificationBadge();
            syncNotificationSettingsUI();
            syncIntegrationSettingsUI();
            syncCompanyBrandingFormUI();
            updateBackupStatusLine();
            showToast(`Imported ${list.length} studies (${mode})`, 'success');
        }

        function confirmBackupImport(mode) {
            if (!pendingBackupImport) return;
            if (mode === 'replace') {
                if (!confirm('Replace will overwrite ALL studies on THIS browser with the backup. Continue?')) return;
                if (!confirm('Final check: current studies on this device will be replaced. Proceed?')) return;
            }
            const data = pendingBackupImport;
            closeBackupImportModal();
            applyBackupImport(data, mode);
            closeAdminSettingsModal();
        }

        function handleImportAllStudiesJSON(event) {
            if (!currentUser || currentUser.role !== 'ADMIN') return;
            const file = event.target?.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const data = JSON.parse(reader.result);
                    const validation = validateImportPayload(data);
                    if (!validation.ok) {
                        showToast(['Import failed', ...validation.errors], 'warn');
                        return;
                    }
                    const studyCount = validation.studiesArr.length;
                    const schema = (!Array.isArray(data) && data.schema) ? data.schema : 'legacy export';
                    const when = (!Array.isArray(data) && data.exportedAt) ? String(data.exportedAt).slice(0, 19).replace('T', ' ') : 'unknown date';
                    const ver = (!Array.isArray(data) && (data.appVersion || data.exportVersion)) || '';
                    openBackupImportModal(
                        Array.isArray(data) ? { studies: data } : data,
                        studyCount,
                        `${studyCount} studies · ${schema}${ver ? ` · from app v${ver}` : ''} · exported ${when}`
                    );
                } catch (err) {
                    showToast('Import failed: invalid JSON file.', 'warn');
                    console.error('Import error:', err);
                }
            };
            reader.readAsText(file);
        }

        function exportVisibleStudiesJSON() {
            const visible = getFilteredStudiesForList();
            if (visible.length === 0) {
                showToast('No studies to export for the current filters.', 'warn');
                return;
            }
            const areaFilter = document.getElementById('studies-area-filter');
            const areaVal = areaFilter?.value || '';
            const data = {
                exportedAt: new Date().toISOString(),
                filter: {
                    area: areaVal || 'all',
                    search: document.getElementById('studies-search')?.value?.trim() || ''
                },
                studyCount: visible.length,
                studies: visible
            };
            const uri = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2));
            const link = document.createElement('a');
            const suffix = areaVal ? areaVal.replace(/[^a-z0-9]/gi, '_') : 'filtered';
            link.href = uri;
            link.download = `TimeTrack_Studies_${suffix}_${new Date().toISOString().slice(0, 10)}.json`;
            link.click();
        }

        // ---------- Delete element (in capture table) ----------
        function deleteElement(index) {
            if (isReadOnlyMode() || workflowMode === 'cycles') return;
            if (!confirm('Delete this element?')) return;
            laps.splice(index, 1);
            // renumber
            laps.forEach((l, i) => l.number = i + 1);
            renderLaps();
            saveToStorage();
        }

        function setElementWorkType(index, workType) {
            if (isReadOnlyMode() || workflowMode === 'cycles') return;
            if (!laps[index]) return;
            laps[index].workType = workType;
            renderLaps();
            refreshTAKT();
            saveToStorage();
        }

        function addPeriodicWorkItem(itemType) {
            if (isReadOnlyMode()) return;
            togglePeriodicWorkSection(true);
            periodicWorkItems.push({
                id: Date.now(),
                name: itemType === 'changeover' ? 'Tool Change' : 'Periodic Task',
                itemType: itemType || 'periodic',
                observations: [],
                intervalUnits: '',
                remarks: ''
            });
            renderPeriodicWork();
            saveToStorage();
            scrollToCaptureSection('periodic-work-section');
        }

        function deletePeriodicWorkItem(index) {
            if (isReadOnlyMode()) return;
            if (!confirm('Delete this periodic / change-over item?')) return;
            periodicWorkItems.splice(index, 1);
            renderPeriodicWork();
            saveToStorage();
        }

        function updatePeriodicField(index, field, value) {
            if (isReadOnlyMode() || !periodicWorkItems[index]) return;
            periodicWorkItems[index][field] = value;
            saveToStorage();
        }

        function renderPeriodicWork() {
            const section = document.getElementById('periodic-work-section');
            const list = document.getElementById('periodic-work-list');
            if (!section || !list) return;

            const readOnly = isReadOnlyMode();
            const hasFlaggedElements = laps.some(l => !isRegularElement(l));
            const hasItems = periodicWorkItems.length > 0 || hasFlaggedElements;
            section.classList.toggle('hidden', readOnly && !hasItems);
            const addBtns = document.getElementById('periodic-add-btns');
            if (addBtns) addBtns.classList.toggle('hidden', readOnly);
            updateCapturePeriodicBadge();
            syncPeriodicSectionVisibility();

            list.innerHTML = '';
            periodicWorkItems.forEach((item, index) => {
                const stats = calculateStats(item.observations || []);
                const typeLabel = item.itemType === 'changeover' ? 'Change-over' : 'Periodic';
                const capNote = (item.itemType === 'changeover' && stats.count > 0 && item.intervalUnits > 0)
                    ? `≈ ${formatTime(Math.round(stats.avg / item.intervalUnits))}/unit`
                    : '—';

                const row = document.createElement('div');
                row.className = 'periodic-work-row grid grid-cols-1 min-[520px]:grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 border-b border-zinc-800 last:border-0';
                row.innerHTML = `
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-[10px] uppercase tracking-wide text-amber-400 font-semibold shrink-0">${typeLabel}</span>
                            <input type="text" value="${(item.name || '').replace(/"/g, '&quot;')}" ${readOnly ? 'readonly' : ''}
                                onchange="updatePeriodicField(${index}, 'name', this.value)"
                                class="flex-1 min-w-0 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-sm min-h-[44px]" placeholder="Task name">
                        </div>
                        <div class="text-[10px] text-zinc-500 font-mono mt-1 pl-0 min-[520px]:pl-[4.5rem]">Avg ${stats.count ? formatTime(stats.avg) : '—'} · Low/High ${stats.count ? formatTime(stats.min) + ' / ' + formatTime(stats.max) : '— / —'} · Cap ${capNote}</div>
                    </div>
                    <div class="flex items-end min-[520px]:items-center gap-2 flex-wrap sm:flex-nowrap shrink-0 min-[520px]:pl-0 pl-[4.5rem]">
                        <label class="flex flex-col gap-1 shrink-0">
                            <span class="text-[10px] text-zinc-500 uppercase tracking-wide flex items-center gap-0.5 whitespace-nowrap">
                                Interval
                                <button type="button" onclick="showMetricInfo('interval')" class="metric-info-btn text-zinc-500" aria-label="What is Interval?"><i class="fa-solid fa-info-circle text-[10px]"></i></button>
                            </span>
                            <input type="number" min="0" step="1" value="${item.intervalUnits || ''}" ${readOnly ? 'readonly' : ''}
                                onchange="updatePeriodicField(${index}, 'intervalUnits', parseFloat(this.value) || 0)"
                                class="w-24 bg-zinc-950 border border-zinc-700 rounded-xl px-2 py-2 text-sm font-mono text-center min-h-[44px]"
                                title="Units between events (used to calculate capacity impact per unit for change-overs)" placeholder="Units">
                        </label>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="openPeriodicModal(${index})" class="text-xs px-3 py-2 bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center" title="Time observations for this item" aria-label="Time observations"><i class="fa-solid fa-clock"></i></button>
                            ${readOnly ? '' : `<button type="button" onclick="deletePeriodicWorkItem(${index})" class="text-xs px-3 py-2 text-red-400 hover:text-red-500 min-h-[44px] min-w-[44px] flex items-center justify-center" title="Delete item" aria-label="Delete item"><i class="fa-solid fa-trash"></i></button>`}
                        </div>
                    </div>
                `;
                list.appendChild(row);
            });
        }

        const METRIC_INFO = {
            va: {
                title: 'VA — Value-Added',
                body: 'Work the customer pays for — it directly changes the product or completes something they ordered. Examples: installing a part, tightening a fastener that finishes the assembly, testing a function the customer expects. VA time is what you want to maximize in a cycle.'
            },
            nnva: {
                title: 'NNVA — Necessary Non-Value-Added',
                body: 'Work that does not add value from the customer\'s view but is still required with today\'s layout or equipment. Examples: walking to a parts rack, opening a container, unavoidable machine wait. Tag these for kaizen — the goal is to reduce NNVA over time without hurting quality or safety.'
            },
            waste: {
                title: 'Waste',
                body: 'Activity that uses time without adding value and could be removed right now. Examples: searching for a tool, rework from a defect, extra motion, over-processing. Marking waste helps prioritize the fastest CI wins on the shop floor.'
            },
            vaCategories: {
                title: 'VA, NNVA & Waste',
                body: 'Every regular element is classified as Value-Added (VA), Necessary Non-Value-Added (NNVA), or Waste. VA is customer-paying work. NNVA is required today but not value-added — a kaizen target. Waste could be eliminated now. Together these drive %VA and kaizen focus without changing how standard times are calculated.'
            },
            pctVa: {
                title: '%VA of WACT',
                body: 'The share of this study\'s WACT that is value-added work. Higher %VA means less NNVA and waste in the cycle. Shown on the Standardization Document and in line reports — useful when comparing stations or tracking kaizen progress.'
            },
            lineTact: {
                title: 'Line TACT',
                body: 'The slowest station WACT on a line — the bottleneck pace. In Line Balance & Reporting, the longest bar in an area sets line TACT. Customer Takt is the demand target; line TACT is what the line can actually deliver today.'
            },
            standardTime: {
                title: 'Standard Time',
                body: 'The time budget for one element after observations: average observed time × (1 + allowance%). Used in WACT rollups, the elements table STD column, and the Standardization Document.'
            },
            elementLap: {
                title: 'Element Lap',
                body: 'In Define Elements mode, splits the main timer when one task ends and the next begins. In Time Cycles mode, records a split observation to the current element without resetting the cycle timer.'
            },
            fluct: {
                title: 'FLUCT (Max − Min) & FLUCT %',
                body: 'FLUCT (Max − Min) is the time spread between your fastest and slowest observations — shown in mm:ss for full cycles or individual elements. FLUCT % expresses that same range as a percentage of the average: (Max − Min) ÷ Avg × 100. Example: if avg = 40s and spread = 8s, FLUCT = 00:08.00 and FLUCT % = 20%. Lower values mean more consistent work. High FLUCT % on a specific element pinpoints method variation — a strong Kaizen target.'
            },
            performance: {
                title: 'Performance % (this station)',
                body: 'Performance compares this station\'s WACT to customer Takt. It is a process-capability signal for the station being studied — not overall line performance. Near or under 100% means this station can meet demand at the pace measured. Combine multiple station studies in Line Balance & Reporting for true line metrics.'
            },
            wact: {
                title: 'WACT / Avg Cycle',
                body: 'WACT is your observed work pace from this study — element standards summed, or average cycle plus allowance. It reflects how the job is actually running today, not the customer demand target.'
            },
            takt: {
                title: 'Takt Time',
                body: 'Takt is the customer-driven pace: available productive minutes divided by units needed. In a single study, compare this station\'s WACT to Takt for process capability. True line TACT and balance come from combining multiple station studies in Line Balance & Reporting. Staffing OR% lives on the second tab of the same Line Tools modal (expected vs actual output).'
            },
            wactResult: {
                title: 'Current WACT (this station)',
                body: 'Live WACT from this station\'s study — element standards summed, or average cycle plus allowance. Compare to Takt for station-level process capability. Line speed and balance are calculated when multiple station studies are combined in Line Balance & Reporting.'
            },
            headroom: {
                title: 'Headroom to Takt (this station)',
                body: 'Headroom is the gap between Takt and this station\'s WACT. Positive headroom means this station is faster than required (buffer at this station). Negative means this station is slower than Takt. Use Line Balance & Reporting to see which station sets line TACT and overall balance.'
            },
            allowance: {
                title: 'Allowance %',
                body: 'Allowance adds normal fatigue, personal needs, and minor delays to observed times. Standard Time = average observed time × (1 + allowance%). Typical manufacturing allowance is 10–15%; adjust to match your site policy.'
            },
            variance: {
                title: 'Element FLUCT %',
                body: 'FLUCT % on each element is the observation range as a percentage of average: (Max − Min) ÷ Avg × 100. High FLUCT % on one element pinpoints inconsistent method — a good place to standardize or train.'
            },
            availableWorkTime: {
                title: 'Available Work Time',
                body: 'This is productive time left after subtracting breaks and non-value-added time from the shift. Takt uses this number — not raw shift length — so meetings and changeovers do not distort the pace calculation.'
            },
            interval: {
                title: 'Interval (units)',
                body: 'Units between events — how many regular units are produced between each occurrence of this periodic or change-over task. Used to calculate capacity impact per unit for change-overs (avg task time ÷ interval).'
            }
        };

        function showMetricInfo(key) {
            const info = METRIC_INFO[key];
            if (!info) return;
            const titleEl = document.getElementById('metric-info-title');
            const bodyEl = document.getElementById('metric-info-body');
            const modal = document.getElementById('metric-info-modal');
            if (!titleEl || !bodyEl || !modal) return;
            titleEl.textContent = info.title;
            bodyEl.textContent = info.body;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeMetricInfo() {
            const modal = document.getElementById('metric-info-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        const GLOSSARY_TERMS = [
            { id: 'va', term: 'VA (Value-Added)', body: 'Work the customer pays for — directly changes the product. Maximize this time in every cycle.' },
            { id: 'nnva', term: 'NNVA (Necessary Non-Value-Added)', body: 'Required today but not value-added — walking, opening containers, unavoidable waits. Kaizen target.' },
            { id: 'waste', term: 'Waste', body: 'Could be removed now — searching, rework, extra motion, over-processing. Fastest CI wins.' },
            { id: 'wact', term: 'WACT', body: 'Work Allowed Cycle Time — total standard time for this station (elements summed, or avg cycle + allowance). How the job runs today.' },
            { id: 'takt', term: 'Takt / TAKT Time', body: 'Customer rhythm: available productive minutes ÷ units needed. The pace required to meet demand.' },
            { id: 'lineTact', term: 'Line TACT', body: 'Slowest station WACT on a line — the bottleneck. Sets what the line can deliver.' },
            { id: 'fluct', term: 'FLUCT / FLUCT %', body: 'Time spread on an element or cycle: (slowest − fastest) ÷ average. High FLUCT = inconsistent method.' },
            { id: 'allowance', term: 'Allowance %', body: 'Adds normal fatigue, personal needs, and minor delays. Standard Time = avg × (1 + allowance%).' },
            { id: 'standardTime', term: 'Standard Time', body: 'Observed average plus allowance — the time budget for one element in WACT and Std Doc.' },
            { id: 'pctVa', term: '%VA', body: 'Share of WACT that is value-added. Higher is better — less NNVA and waste in the cycle.' },
            { id: 'performance', term: 'Performance %', body: 'This station\'s WACT vs customer Takt. Under 100% means the station can keep up at measured pace.' },
            { id: 'headroom', term: 'Headroom to Takt', body: 'Gap between Takt and WACT. Positive = faster than needed; negative = slower than Takt.' },
            { id: 'elementLap', term: 'Element Lap', body: 'Splits or records element timing while the main timer runs — use per task in Define Elements, or per element inside a cycle.' },
            { id: 'periodic', term: 'Periodic / Change-over', body: 'Tasks timed separately from regular elements — excluded from WACT rollup (e.g. tool changes every N units).' }
        ];

        function renderGlossaryBody() {
            const el = document.getElementById('glossary-body');
            if (!el) return;
            el.innerHTML = GLOSSARY_TERMS.map((item) => {
                const metricKey = METRIC_INFO[item.id] ? item.id : null;
                const moreBtn = metricKey
                    ? `<button type="button" onclick="closeGlossaryModal(); showMetricInfo('${metricKey}')" class="glossary-more-link">More detail</button>`
                    : '';
                return `<article class="glossary-term" id="glossary-term-${item.id}">
                    <h3 class="glossary-term-title">${item.term}</h3>
                    <p class="glossary-term-body">${item.body}</p>
                    ${moreBtn}
                </article>`;
            }).join('');
        }

        function openGlossaryModal() {
            const modal = document.getElementById('glossary-modal');
            if (!modal) return;
            renderGlossaryBody();
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeGlossaryModal() {
            const modal = document.getElementById('glossary-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        // ---------- Standardization Document ----------
        function escapeStdDocHtml(str) {
            return escapeHtml(str);
        }

        function sanitizeStdDocRichHtml(html) {
            if (!html) return '';
            const tmp = document.createElement('div');
            tmp.innerHTML = html;
            tmp.querySelectorAll('script, style, iframe, object, embed').forEach(el => el.remove());
            tmp.querySelectorAll('*').forEach(el => {
                [...el.attributes].forEach(attr => {
                    if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
                });
            });
            return tmp.innerHTML;
        }

        function getCaptureStudySnapshot() {
            const allowance = getAllowance();
            const { shift, shiftCustom } = getShiftFromUI();
            const demand = parseFloat(document.getElementById('takt-demand')?.value) || 0;
            const shiftHrs = parseFloat(document.getElementById('takt-shift-hours')?.value) || 0;
            const breaksMin = parseFloat(document.getElementById('takt-breaks-min')?.value) || 0;
            const wactSec = getCurrentWACT();
            const taktSec = computeTaktSeconds(demand, shiftHrs, breaksMin);
            let headroomPct = null;
            if (wactSec > 0 && taktSec > 0) {
                headroomPct = Math.round((1 - wactSec / taktSec) * 100);
            }

            const elementsWithStandards = laps.map((lap, idx) => {
                const st = calculateStats(lap.observations || []);
                return {
                    ...lap,
                    number: lap.number || (idx + 1),
                    name: lap.name || `Element ${idx + 1}`,
                    observations: lap.observations || [],
                    standardTime: st.count > 0 ? getStandardTime(st.avg, allowance) : null,
                    obsAvg: st.count > 0 ? st.avg : null,
                    obsMin: st.count > 0 ? st.min : null,
                    obsMax: st.count > 0 ? st.max : null,
                    obsStd: st.count > 0 ? st.std : null,
                    obsCount: st.count
                };
            });
            return {
                studyName: document.getElementById('study-name')?.value.trim() || 'Untitled Study',
                area: document.getElementById('area-select')?.value || 'Unspecified',
                station: document.getElementById('station-input')?.value?.trim() || '',
                ...getCaptureMetaFields(),
                targetOutput: demand > 0 ? demand : null,
                shift,
                shiftCustom,
                date: document.getElementById('study-date')?.value || new Date().toISOString().split('T')[0],
                lastModified: captureStudyId
                    ? (studies.find(s => s.id === captureStudyId)?.lastModified || new Date().toISOString())
                    : new Date().toISOString(),
                createdBy: currentUser?.name || 'Unknown',
                allowancePct: allowance,
                workflowMode,
                laps: elementsWithStandards,
                cycleTimes: [...cycleTimes],
                periodicWorkItems: JSON.parse(JSON.stringify(periodicWorkItems)),
                workInstructions: JSON.parse(JSON.stringify(workInstructions)),
                childStudyRefs: normalizeChildStudyRefs(captureChildStudyRefs),
                studyType: captureChildStudyRefs.length > 0 ? 'composite' : 'atomic',
                metrics: (() => {
                    const vaBreakdown = computeStudyVaBreakdown(elementsWithStandards, allowance);
                    return {
                        wactSec, taktSec, headroomPct, taktDemand: demand, taktShiftHours: shiftHrs, taktBreaksMin: breaksMin,
                        pctVa: vaBreakdown.pctVa,
                        vaMs: vaBreakdown.vaMs,
                        nnvaMs: vaBreakdown.nnvaMs,
                        wasteMs: vaBreakdown.wasteMs
                    };
                })()
            };
        }

        function studyHasLocalDocumentData(study) {
            if (!study) return false;
            if (study.workflowMode === 'cycles') {
                const hasCycles = (study.cycleTimes?.length || 0) > 0;
                const hasElementObs = (study.laps || []).some(l => (l.observations || []).length > 0);
                return hasCycles || hasElementObs;
            }
            return (study.laps?.length || 0) > 0;
        }

        function studyHasDocumentData(study) {
            if (!study) return false;
            if (getStudyType(study) === 'composite' && (study.childStudyRefs || []).length > 0) {
                const hasChildren = normalizeChildStudyRefs(study.childStudyRefs).some(ref => {
                    const child = resolveChildStudy(ref.studyId);
                    return child && studyHasLocalDocumentData(child);
                });
                return studyHasLocalDocumentData(study) || hasChildren;
            }
            return studyHasLocalDocumentData(study);
        }

        function buildStdDocElementsTable(study, allowance) {
            const regularLaps = (study.laps || []).filter(isRegularElement);
            if (!regularLaps.length) return '';

            let totalStdMs = 0;
            const rows = regularLaps.map((lap) => {
                const st = getLapStats(lap, allowance);
                if (st.standardTime) totalStdMs += st.standardTime;
                return buildStdDocElementRow(lap, lap.number || 1, allowance, true);
            }).join('');

            const hasObs = regularLaps.some(l => (l.observations || []).length > 0);
            if (!hasObs) return '';

            return `
                <div class="std-doc-section-title">Work Elements — Isolated Observations</div>
                ${buildStdDocVaSummaryHtml(study, allowance)}
                <p class="std-doc-note">Element observations recorded via Element Lap during cycle timing. Allowance: ${allowance}% &nbsp;·&nbsp; Standard Time = Avg × (1 + allowance%)</p>
                <table class="std-doc-table std-doc-table-bordered">
                    <thead><tr>
                        <th>#</th><th>Work Element</th><th>Low</th><th>Avg</th><th>High</th><th>Std Dev</th><th>Std Time</th><th>FLUCT %</th><th title="VA = value-added · NNVA = necessary non-value-added · Waste = removable loss">VA</th><th>Remarks</th>
                    </tr></thead>
                    <tbody>${rows}
                        <tr class="std-doc-total">
                            <td colspan="2">Sum of Element Standards (reference)</td>
                            <td colspan="4"></td>
                            <td class="mono std-doc-std">${totalStdMs > 0 ? formatTime(totalStdMs) : '—'}</td>
                            <td colspan="3">Compare to WACT from cycles</td>
                        </tr>
                    </tbody>
                </table>`;
        }

        function buildStdDocHeaderCell(label, value) {
            return `<td><span class="std-doc-hdr-lbl">${label}</span><span class="std-doc-hdr-val">${value}</span></td>`;
        }

        function buildStdDocVaSummaryHtml(study, allowance) {
            const breakdown = computeStudyVaBreakdown(study, allowance);
            if (!breakdown.totalMs) return '';
            const vaTime = breakdown.vaMs > 0 ? formatTime(breakdown.vaMs) : '—';
            const nnvaTime = breakdown.nnvaMs > 0 ? formatTime(breakdown.nnvaMs) : '—';
            const wasteTime = breakdown.wasteMs > 0 ? formatTime(breakdown.wasteMs) : '—';
            const pctLabel = breakdown.pctVa != null ? `${breakdown.pctVa}%` : '—';
            const pctTip = getVaShortTip('value-added').replace(/'/g, '&#39;');
            const nnvaTip = getVaShortTip('necessary-nva').replace(/'/g, '&#39;');
            const wasteTip = getVaShortTip('waste').replace(/'/g, '&#39;');
            return `
                <div class="std-doc-va-summary">
                    <span class="std-doc-va-pill va" title="%VA — share of WACT that is value-added work"><strong>%VA of WACT:</strong> ${pctLabel}</span>
                    <span class="std-doc-va-pill va" title="${pctTip}"><strong>VA:</strong> ${vaTime}</span>
                    <span class="std-doc-va-pill nnva" title="${nnvaTip}"><strong>NNVA:</strong> ${nnvaTime}</span>
                    <span class="std-doc-va-pill waste" title="${wasteTip}"><strong>Waste:</strong> ${wasteTime}</span>
                </div>`;
        }

        function buildStdDocElementRow(lap, idx, allowance, includeInWact) {
            const st = getLapStats(lap, allowance);
            if (includeInWact && st.standardTime) {
                // counted by caller
            }
            const name = escapeStdDocHtml(formatElementLabel(lap, idx));
            const num = lap.number || (idx + 1);
            const typeTag = lap.workType && lap.workType !== 'regular'
                ? `<span class="std-doc-type-tag">${lap.workType === 'changeover' ? 'C/O' : 'PER'}</span> `
                : '';
            const vaTag = isRegularElement(lap)
                ? `<span class="std-doc-va-tag ${normalizeVaCategory(lap.vaCategory).replace(/-/g, '_')}" title="${getVaShortTip(lap.vaCategory).replace(/"/g, '&quot;')}">${getVaCategoryLabel(lap.vaCategory)}</span> `
                : '';
            const keyPoints = lap.keyPoints?.trim() ? escapeStdDocHtml(lap.keyPoints.trim()) : '';
            const reasonsWhy = lap.reasonsWhy?.trim() ? escapeStdDocHtml(lap.reasonsWhy.trim()) : '';
            const detailRows = [
                keyPoints ? `<tr class="std-doc-kp-row"><td></td><td colspan="9"><span class="std-doc-kp-lbl">Key Points</span> ${keyPoints}</td></tr>` : '',
                reasonsWhy ? `<tr class="std-doc-kp-row"><td></td><td colspan="9"><span class="std-doc-kp-lbl">Reasons Why</span> ${reasonsWhy}</td></tr>` : ''
            ].join('');
            return `<tr>
                <td class="std-doc-num">${num}</td>
                <td>${typeTag}${vaTag}${name}</td>
                <td class="mono">${st.count > 0 ? formatTime(st.min) : '—'}</td>
                <td class="mono">${st.count > 0 ? formatTime(st.avg) : '—'}</td>
                <td class="mono">${st.count > 0 ? formatTime(st.max) : '—'}</td>
                <td class="mono">${st.count > 0 ? formatTime(st.std) : '—'}</td>
                <td class="mono std-doc-std">${st.standardTime ? formatTime(st.standardTime) : '—'}</td>
                <td class="mono">${st.count >= 2 ? formatFluctPctDisplay(st.min, st.max, st.avg) : '—'}</td>
                <td class="mono std-doc-va-col" title="${isRegularElement(lap) ? getVaShortTip(lap.vaCategory).replace(/"/g, '&quot;') : ''}">${isRegularElement(lap) ? getVaCategoryLabel(lap.vaCategory) : '—'}</td>
                <td class="std-doc-remarks">${keyPoints || reasonsWhy ? 'See below' : ''}</td>
            </tr>${detailRows}`;
        }

        function buildStdDocPeriodicRows(study, allowance) {
            const rows = [];
            let n = 0;

            (study.laps || []).forEach((lap, idx) => {
                if (isRegularElement(lap)) return;
                const st = getLapStats(lap, allowance);
                const typeLabel = lap.workType === 'changeover' ? 'Change-over' : 'Periodic';
                const fluctNote = st.count >= 2 ? ' · FLUCT ' + formatFluctPctDisplay(st.min, st.max, st.avg) : '';
                rows.push(`<tr>
                    <td class="std-doc-num">${++n}</td>
                    <td>${escapeStdDocHtml(formatElementLabel(lap, idx))}</td>
                    <td>${typeLabel}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.min) : '—'}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.avg) : '—'}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.max) : '—'}</td>
                    <td class="mono">—</td>
                    <td class="mono">Excluded from WACT</td>
                    <td class="std-doc-remarks">Flagged element${fluctNote}</td>
                </tr>`);
            });

            (study.periodicWorkItems || []).forEach(item => {
                const st = calculateStats(item.observations || []);
                const typeLabel = item.itemType === 'changeover' ? 'Change-over' : 'Periodic';
                const capImpact = (item.itemType === 'changeover' && st.count > 0 && item.intervalUnits > 0)
                    ? formatTime(Math.round(st.avg / item.intervalUnits)) + '/unit'
                    : (st.count > 0 ? formatTime(st.avg) + ' (batch)' : '—');
                rows.push(`<tr>
                    <td class="std-doc-num">${++n}</td>
                    <td>${escapeStdDocHtml(item.name || 'Task')}</td>
                    <td>${typeLabel}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.min) : '—'}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.avg) : '—'}</td>
                    <td class="mono">${st.count > 0 ? formatTime(st.max) : '—'}</td>
                    <td class="mono">${item.intervalUnits > 0 ? item.intervalUnits + ' units' : '—'}</td>
                    <td class="mono">${capImpact}</td>
                    <td class="std-doc-remarks">${escapeStdDocHtml(item.remarks || '')}</td>
                </tr>`);
            });

            return rows.join('');
        }

        function buildStdDocWorkInstructionsBlock(instructions, title = 'Work Instructions') {
            if (!instructions?.length) return '';
            const steps = instructions.map((instr, idx) => {
                const body = sanitizeStdDocRichHtml(instr.html || '');
                const img = instr.imageBase64
                    ? `<img src="${instr.imageBase64}" alt="Step ${idx + 1}" class="std-doc-wi-img">`
                    : '';
                return `<div class="std-doc-wi-step">
                    <span class="std-doc-wi-num">${idx + 1}</span>
                    <div class="std-doc-wi-body">${body || '<em>No text for this step.</em>'}${img}</div>
                </div>`;
            }).join('');
            return `${buildStdDocWiCompanyBarHtml()}<div class="std-doc-section-title">${title}</div>${steps}`;
        }

        function buildStdDocTimingSection(study, allowance, sectionTitle, totalLabel) {
            if (!study) return '';

            if (study.workflowMode === 'cycles' && study.cycleTimes?.length) {
                const avg = study.cycleTimes.reduce((a, b) => a + b, 0) / study.cycleTimes.length;
                const min = Math.min(...study.cycleTimes);
                const max = Math.max(...study.cycleTimes);
                const stdCycle = getStandardTime(Math.round(avg), allowance);
                const rows = study.cycleTimes.map((t, i) =>
                    `<tr>
                        <td class="std-doc-num">${i + 1}</td>
                        <td>Cycle ${i + 1}</td>
                        <td class="mono">${formatTime(t)}</td>
                        <td class="mono">${formatTime(t)}</td>
                        <td class="mono">${formatTime(t)}</td>
                        <td class="mono">—</td>
                        <td class="mono">—</td>
                        <td class="mono">—</td>
                        <td class="std-doc-remarks"></td>
                    </tr>`
                ).join('');
                let html = `
                    <div class="std-doc-section-title">${sectionTitle || 'Cycle Observations'}</div>
                    <table class="std-doc-table std-doc-table-bordered">
                        <thead><tr>
                            <th>#</th><th>Cycle</th><th>Low</th><th>Avg</th><th>High</th><th>Std Dev</th><th>Std Time</th><th>FLUCT %</th><th>Remarks</th>
                        </tr></thead>
                        <tbody>${rows}
                            <tr class="std-doc-total">
                                <td colspan="2">${totalLabel || `Standard Cycle (Avg + ${allowance}% allowance)`}</td>
                                <td class="mono">${formatTime(min)}</td>
                                <td class="mono">${formatTime(Math.round(avg))}</td>
                                <td class="mono">${formatTime(max)}</td>
                                <td class="mono">—</td>
                                <td class="mono std-doc-std">${formatTime(stdCycle)}</td>
                                <td class="mono">${study.cycleTimes.length > 1 ? formatFluctPctDisplay(min, max, Math.round(avg)) : '—'}</td>
                                <td>WACT</td>
                            </tr>
                        </tbody>
                    </table>`;
                const elementDetail = buildStdDocElementsTable(study, allowance);
                if (elementDetail) html += elementDetail;
                return html;
            }

            if (!study.laps?.length) return '';

            const regularLaps = study.laps.filter(isRegularElement);
            let totalStdMs = 0;
            const rows = regularLaps.map((lap) => {
                const st = getLapStats(lap, allowance);
                if (st.standardTime) totalStdMs += st.standardTime;
                return buildStdDocElementRow(lap, lap.number || 1, allowance, true);
            }).join('');

            return `
                <div class="std-doc-section-title">${sectionTitle || 'Work Elements — Standard Times'}</div>
                ${buildStdDocVaSummaryHtml(study, allowance)}
                <p class="std-doc-note">Allowance: ${allowance}% &nbsp;·&nbsp; Standard Time = Avg × (1 + allowance%) &nbsp;·&nbsp; Periodic / change-over items listed separately below</p>
                <table class="std-doc-table std-doc-table-bordered">
                    <thead><tr>
                        <th>#</th><th>Work Element</th><th>Low</th><th>Avg</th><th>High</th><th>Std Dev</th><th>Std Time</th><th>FLUCT %</th><th title="VA = value-added · NNVA = necessary non-value-added · Waste = removable loss">VA</th><th>Remarks</th>
                    </tr></thead>
                    <tbody>${rows || `<tr><td colspan="10" style="color:#71717a;">No regular elements recorded.</td></tr>`}
                        <tr class="std-doc-total">
                            <td colspan="2">${totalLabel || 'Total Standard Time (WACT)'}</td>
                            <td colspan="4"></td>
                            <td class="mono std-doc-std">${totalStdMs > 0 ? formatTime(totalStdMs) : '—'}</td>
                            <td colspan="3">sec/unit pace target</td>
                        </tr>
                    </tbody>
                </table>`;
        }

        function buildStdDocCompositeRollupTable(study, allowance) {
            const localMs = getStudyLocalWACT(study);
            const refs = normalizeChildStudyRefs(study.childStudyRefs || []);
            const rows = [];

            rows.push(`<tr>
                <td>Local station work</td>
                <td>—</td>
                <td class="mono">${(study.laps || []).filter(isRegularElement).length}</td>
                <td class="mono std-doc-std">${localMs > 0 ? formatTime(localMs) : '—'}</td>
            </tr>`);

            refs.forEach((ref, idx) => {
                const child = resolveChildStudy(ref.studyId);
                const label = escapeStdDocHtml(ref.processLabel || `Process ${idx + 1}`);
                if (!child) {
                    rows.push(`<tr class="std-doc-process-missing-row">
                        <td>${label}</td>
                        <td><span class="std-doc-process-missing">Missing study #${ref.studyId}</span></td>
                        <td class="mono">—</td>
                        <td class="mono">—</td>
                    </tr>`);
                    return;
                }
                const childWact = getStudyWACT(child);
                const elCount = child.workflowMode === 'cycles'
                    ? (child.cycleTimes?.length || 0)
                    : (child.laps || []).filter(isRegularElement).length;
                rows.push(`<tr>
                    <td>${label}</td>
                    <td>${escapeStdDocHtml(child.studyName || 'Untitled')}${child.station ? ' · ' + escapeStdDocHtml(child.station) : ''}</td>
                    <td class="mono">${elCount || '—'}</td>
                    <td class="mono std-doc-std">${childWact > 0 ? formatTime(childWact) : '—'}</td>
                </tr>`);
            });

            const totalMs = getStudyWACT(study);
            return `
                <div class="std-doc-section-title">Composite Study — WACT Rollup</div>
                <p class="std-doc-note">Rollup sums local station elements plus linked sub-process studies. Child observations remain in their source studies.</p>
                <table class="std-doc-table std-doc-table-bordered std-doc-rollup-table">
                    <thead><tr>
                        <th>Process</th><th>Source Study</th><th>Elements / Cycles</th><th>WACT</th>
                    </tr></thead>
                    <tbody>${rows.join('')}
                        <tr class="std-doc-total">
                            <td colspan="3">Total WACT (rollup)</td>
                            <td class="mono std-doc-std">${totalMs > 0 ? formatTime(totalMs) : '—'}</td>
                        </tr>
                    </tbody>
                </table>`;
        }

        function buildStdDocChildProcessSection(ref, processNum, allowance) {
            const label = escapeStdDocHtml(ref.processLabel || `Process ${processNum}`);
            const child = resolveChildStudy(ref.studyId);

            if (!child) {
                return `<div class="std-doc-process-block std-doc-process-missing-block">
                    <div class="std-doc-process-title">Sub-Process ${processNum}: ${label}</div>
                    <p class="std-doc-note">Linked study #${ref.studyId} is missing. Remove or re-link this reference in the parent study.</p>
                </div>`;
            }

            const childAllowance = child.allowancePct || allowance;
            const childStation = child.station?.trim() || '—';
            const childWact = getStudyWACT(child);
            const status = escapeStdDocHtml((child.status || 'draft').toUpperCase());

            let body = '';
            const timing = buildStdDocTimingSection(
                child,
                childAllowance,
                'Work Elements — Standard Times',
                'Sub-Process WACT'
            );
            if (timing) body += timing;

            const periodicRows = buildStdDocPeriodicRows(child, childAllowance);
            if (periodicRows) {
                body += `
                    <div class="std-doc-subsection-title">Periodic Work &amp; Change-overs</div>
                    <table class="std-doc-table std-doc-table-bordered std-doc-periodic-table">
                        <thead><tr>
                            <th>#</th><th>Process / Task</th><th>Type</th><th>Low</th><th>Avg</th><th>High</th><th>Interval</th><th>Cap. Impact</th><th>Remarks</th>
                        </tr></thead>
                        <tbody>${periodicRows}</tbody>
                    </table>`;
            }

            body += buildStdDocWorkInstructionsBlock(child.workInstructions, 'Work Instructions (source study)');

            if (!body) {
                body = '<p class="std-doc-note">No timing data recorded in the linked source study.</p>';
            }

            return `<div class="std-doc-process-block">
                <div class="std-doc-process-title">Sub-Process ${processNum}: ${label}</div>
                <div class="std-doc-process-meta">
                    Source: <strong>${escapeStdDocHtml(child.studyName || 'Untitled')}</strong>
                    · ${escapeStdDocHtml(child.area || '—')} · Station ${escapeStdDocHtml(childStation)}
                    · ${escapeStdDocHtml(child.date || '—')} · Status ${status}
                    · WACT <span class="mono std-doc-std">${childWact > 0 ? formatTime(childWact) : '—'}</span>
                </div>
                ${body}
            </div>`;
        }

        function buildStdDocCompositeBody(study, allowance) {
            let html = buildStdDocCompositeRollupTable(study, allowance);

            if (studyHasLocalDocumentData(study)) {
                html += buildStdDocTimingSection(
                    study,
                    allowance,
                    'Local Station Work — Standard Times',
                    'Local Standard Time'
                );
            }

            normalizeChildStudyRefs(study.childStudyRefs || []).forEach((ref, idx) => {
                html += buildStdDocChildProcessSection(ref, idx + 1, allowance);
            });

            return html;
        }

        function buildStandardizationDocumentHTML(study) {
            const allowance = study.allowancePct || 12;
            const station = study.station?.trim() || '—';
            const isComposite = getStudyType(study) === 'composite' && (study.childStudyRefs || []).length > 0;
            const generatedAt = new Date().toLocaleString();
            const lastUpdated = study.lastModified
                ? new Date(study.lastModified).toLocaleString()
                : (study.date || generatedAt);
            const metrics = getStudyMetrics(study);
            const availMin = getStudyAvailableWorkMin(study);
            const demand = study.metrics?.taktDemand;
            const taktDisplay = metrics.taktSec ? formatTime(metrics.taktSec * 1000) : '—';
            const wactDisplay = metrics.wactSec ? formatTime(metrics.wactSec) : '—';
            const headroom = metrics.headroomPct != null ? metrics.headroomPct + '%' : '—';

            let cycleFluct = '—';
            let cycleFluctPct = '—';
            if (study.workflowMode === 'cycles' && study.cycleTimes?.length > 1) {
                const min = Math.min(...study.cycleTimes);
                const max = Math.max(...study.cycleTimes);
                const avg = study.cycleTimes.reduce((a, b) => a + b, 0) / study.cycleTimes.length;
                cycleFluct = formatTime(max - min);
                cycleFluctPct = formatFluctPctDisplay(min, max, Math.round(avg));
            }

            let elementsSection = '';
            if (isComposite) {
                elementsSection = buildStdDocCompositeBody(study, allowance);
            } else {
                elementsSection = buildStdDocTimingSection(study, allowance);
                if (!elementsSection) elementsSection = '<p class="std-doc-note">No timing data recorded.</p>';
            }

            const periodicRows = buildStdDocPeriodicRows(study, allowance);
            let periodicSection = '';
            if (periodicRows) {
                const periodicTitle = isComposite ? 'Local Station — Periodic Work &amp; Change-overs' : 'Periodic Work &amp; Change-overs';
                periodicSection = `
                    <div class="std-doc-section-title">${periodicTitle}</div>
                    <p class="std-doc-note">Non-regular work timed separately — not included in WACT. Capacity impact shows amortized time per unit when interval is known.</p>
                    <table class="std-doc-table std-doc-table-bordered std-doc-periodic-table">
                        <thead><tr>
                            <th>#</th><th>Process / Task</th><th>Type</th><th>Low</th><th>Avg</th><th>High</th><th>Interval</th><th>Cap. Impact</th><th>Remarks</th>
                        </tr></thead>
                        <tbody>${periodicRows}</tbody>
                    </table>`;
            }

            const wiTitle = isComposite ? 'Local Station — Work Instructions' : 'Work Instructions';
            const wiSection = buildStdDocWorkInstructionsBlock(study.workInstructions, wiTitle);

            const kpiFluct = study.workflowMode === 'cycles' ? cycleFluct : '—';
            const kpiFluctPct = study.workflowMode === 'cycles' ? cycleFluctPct : '—';

            return `<div class="std-doc-paper">
                ${buildStdDocBrandHeaderHtml()}
                <h1 class="std-doc-sheet-title">Standard Work — Process Capacity &amp; Instruction Sheet</h1>
                <h2 class="std-doc-title">${escapeStdDocHtml(study.studyName || 'Untitled Study')}${isComposite ? ` <span class="std-doc-composite-badge">Composite · ${(study.childStudyRefs || []).length} process${(study.childStudyRefs || []).length === 1 ? '' : 'es'}</span>` : ''}</h2>

                <table class="std-doc-header-grid">
                    <tr>
                        ${buildStdDocHeaderCell('Operation / Part', escapeStdDocHtml(study.studyName || '—'))}
                        ${buildStdDocHeaderCell('Date', escapeStdDocHtml(study.date || '—'))}
                        ${buildStdDocHeaderCell('Operator / TMO', escapeStdDocHtml(study.createdBy || '—'))}
                    </tr>
                    <tr>
                        ${buildStdDocHeaderCell('Area / Line', escapeStdDocHtml(study.area || '—'))}
                        ${buildStdDocHeaderCell('Station', escapeStdDocHtml(station))}
                        ${buildStdDocHeaderCell('Shift', escapeStdDocHtml(getShiftLabel(study)))}
                    </tr>
                    <tr>
                        ${buildStdDocHeaderCell('Daily Demand', demand > 0 ? demand + ' units/shift' : '—')}
                        ${buildStdDocHeaderCell('Available Time', availMin != null ? availMin + ' min/shift' : '—')}
                        ${buildStdDocHeaderCell('Takt Time', taktDisplay)}
                    </tr>
                    <tr>
                        ${buildStdDocHeaderCell('Observed Operator', escapeStdDocHtml(study.observedOperator || '—'))}
                        ${buildStdDocHeaderCell('Part / SKU', escapeStdDocHtml(study.partNumber || '—'))}
                        ${buildStdDocHeaderCell('Improvement Goals', (() => {
                            const g = normalizeStudyGoals(study.goals);
                            const bits = [];
                            if (g.processSec) bits.push('Process ' + formatTime(g.processSec * 1000));
                            if (g.studySec) bits.push('Study ' + formatTime(g.studySec * 1000));
                            return bits.length ? escapeStdDocHtml(bits.join(' · ')) : '—';
                        })())}
                    </tr>
                </table>

                <table class="std-doc-kpi-grid">
                    <tr>
                        <td><span class="std-doc-hdr-lbl">WACT / Std Time</span><span class="std-doc-hdr-val mono std-doc-std">${wactDisplay}</span></td>
                        <td><span class="std-doc-hdr-lbl">Allowance</span><span class="std-doc-hdr-val">${allowance}%</span></td>
                        <td><span class="std-doc-hdr-lbl">Headroom to Takt</span><span class="std-doc-hdr-val">${headroom}</span></td>
                        <td><span class="std-doc-hdr-lbl">FLUCT (Max−Min)</span><span class="std-doc-hdr-val mono">${kpiFluct}</span></td>
                        <td><span class="std-doc-hdr-lbl">FLUCT %</span><span class="std-doc-hdr-val mono">${kpiFluctPct}</span></td>
                    </tr>
                </table>

                ${elementsSection}
                ${periodicSection}
                ${wiSection}
                <div class="std-doc-section-title">Approval</div>
                <div class="std-doc-signatures">
                    <div class="std-doc-sig-block"><div class="std-doc-sig-line"></div><div class="std-doc-sig-label">Prepared By</div></div>
                    <div class="std-doc-sig-block"><div class="std-doc-sig-line"></div><div class="std-doc-sig-label">Supervisor</div></div>
                    <div class="std-doc-sig-block"><div class="std-doc-sig-line"></div><div class="std-doc-sig-label">Date Approved</div></div>
                </div>
                ${buildStdDocFooterHtml(generatedAt, lastUpdated)}
            </div>`;
        }

        function openStandardizationDocument(study) {
            if (!studyHasDocumentData(study)) {
                showToast('No timing data available to generate a standardization document.', 'warn');
                return;
            }
            const content = document.getElementById('std-doc-content');
            const modal = document.getElementById('std-doc-modal');
            if (!content || !modal) return;
            content.innerHTML = buildStandardizationDocumentHTML(study);
            modal.dataset.studyName = study.studyName || 'Study';
            modal.dataset.studyDate = study.date || new Date().toISOString().split('T')[0];
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            applyStdDocOrientationPreview(getStdDocPdfOrientation());
            syncStdDocOrientationUi();
            const scroll = document.getElementById('std-doc-scroll');
            if (scroll) scroll.scrollTop = 0;
        }

        function openStandardizationDocumentFromCapture() {
            const snapshot = getCaptureStudySnapshot();
            openStandardizationDocument(snapshot);
        }

        function openStandardizationDocumentFromStudy(studyId) {
            const study = studies.find(s => s.id === studyId);
            if (!study) return;
            openStandardizationDocument(study);
        }

        function closeStandardizationDocument() {
            const modal = document.getElementById('std-doc-modal');
            if (!modal) return;
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }

        function getStdDocPdfOrientation() {
            const stored = localStorage.getItem(STD_DOC_PDF_ORIENTATION_KEY);
            return stored === 'portrait' ? 'portrait' : 'landscape';
        }

        function setStdDocPdfOrientation(orientation) {
            const value = orientation === 'portrait' ? 'portrait' : 'landscape';
            localStorage.setItem(STD_DOC_PDF_ORIENTATION_KEY, value);
            applyStdDocOrientationPreview(value);
            syncStdDocOrientationUi(value);
        }

        function getStdDocPageSize(orientation = getStdDocPdfOrientation()) {
            return orientation === 'portrait' ? STD_DOC_LETTER_PORTRAIT : STD_DOC_LETTER_LANDSCAPE;
        }

        function applyStdDocOrientationPreview(orientation) {
            const isLandscape = orientation !== 'portrait';
            const page = getStdDocPageSize(orientation);
            const modal = document.getElementById('std-doc-modal');
            if (modal) modal.classList.toggle('std-doc-modal--landscape', isLandscape);

            const paper = document.querySelector('#std-doc-content .std-doc-paper');
            if (paper) {
                paper.classList.toggle('std-doc-paper--landscape', isLandscape);
                paper.style.width = `${page.widthIn}in`;
                paper.style.maxWidth = `${page.widthIn}in`;
            }

            const toolbarHint = document.getElementById('std-doc-preview-toolbar-hint');
            if (toolbarHint) {
                toolbarHint.textContent = isLandscape
                    ? 'U.S. Letter landscape — 11 × 8.5 in (horizontal flip).'
                    : 'U.S. Letter portrait — 8.5 × 11 in.';
            }

            const hint = document.getElementById('std-doc-mobile-hint');
            if (hint) {
                hint.innerHTML = isLandscape
                    ? '<i class="fa-solid fa-mobile-screen-button text-amber-400 mr-1"></i> Landscape preview — wide element/time tables fit on one PDF page. Tap <strong class="text-zinc-200">Download PDF</strong> for the print-ready file.'
                    : '<i class="fa-solid fa-mobile-screen-button text-amber-400 mr-1"></i> Portrait preview — scroll to read wide tables. Tap <strong class="text-zinc-200">Download PDF</strong> for the full print-ready file.';
            }
        }

        function syncStdDocOrientationUi(orientation) {
            const value = orientation || getStdDocPdfOrientation();
            document.querySelectorAll('[data-std-doc-orient]').forEach(btn => {
                const active = btn.dataset.stdDocOrient === value;
                btn.classList.toggle('std-doc-orient-btn--active', active);
                btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
        }

        function getStdDocPdfFilename() {
            const modal = document.getElementById('std-doc-modal');
            const rawName = modal?.dataset.studyName || 'Study';
            const safeName = rawName.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_') || 'Study';
            const date = modal?.dataset.studyDate || new Date().toISOString().split('T')[0];
            return `TimeTrack_${safeName}_${date}.pdf`;
        }

        function buildStdDocExportNode(paper, orientation = getStdDocPdfOrientation()) {
            const page = getStdDocPageSize(orientation);
            const pageWidthIn = `${page.widthIn}in`;
            const exportNode = paper.cloneNode(true);
            exportNode.style.width = pageWidthIn;
            exportNode.style.maxWidth = pageWidthIn;
            exportNode.style.boxSizing = 'border-box';
            exportNode.style.padding = '0.5in';
            exportNode.style.fontSize = '11pt';
            exportNode.style.transform = 'none';
            exportNode.style.boxShadow = 'none';
            exportNode.style.margin = '0';
            exportNode.querySelectorAll('.std-doc-table, .std-doc-header-grid, .std-doc-kpi-grid, .std-doc-brand').forEach(el => {
                el.style.pageBreakInside = 'avoid';
            });
            const holder = document.createElement('div');
            holder.className = 'std-doc-export-holder';
            holder.style.cssText = `position:fixed;left:-10000px;top:0;width:${pageWidthIn};background:#fff;z-index:-1`;
            holder.appendChild(exportNode);
            document.body.appendChild(holder);
            return { exportNode, holder, orientation: orientation === 'portrait' ? 'portrait' : 'landscape', page };
        }

        function fallbackPrintStandardizationDocument(orientation = getStdDocPdfOrientation()) {
            const modal = document.getElementById('std-doc-modal');
            if (!modal || modal.classList.contains('hidden')) return;
            const isLandscape = orientation !== 'portrait';
            const page = getStdDocPageSize(orientation);
            document.body.classList.add('std-doc-printing');
            if (isLandscape) document.body.classList.add('std-doc-printing-landscape');

            let printStyle = document.getElementById('std-doc-print-orient-style');
            if (!printStyle) {
                printStyle = document.createElement('style');
                printStyle.id = 'std-doc-print-orient-style';
                document.head.appendChild(printStyle);
            }
            printStyle.textContent = isLandscape
                ? `@media print { @page { size: ${page.widthIn}in ${page.heightIn}in; margin: 0.5in; } .std-doc-paper { width: ${page.widthIn}in !important; max-width: ${page.widthIn}in !important; } }`
                : `@media print { @page { size: ${page.widthIn}in ${page.heightIn}in; margin: 0.5in; } .std-doc-paper { width: ${page.widthIn}in !important; max-width: ${page.widthIn}in !important; } }`;

            const cleanup = () => {
                document.body.classList.remove('std-doc-printing', 'std-doc-printing-landscape');
                if (printStyle) printStyle.textContent = '';
                window.removeEventListener('afterprint', cleanup);
            };
            window.addEventListener('afterprint', cleanup);
            window.print();
        }

        async function downloadStandardizationDocumentPdf() {
            const paper = document.querySelector('#std-doc-content .std-doc-paper');
            if (!paper) return;

            const btns = [...document.querySelectorAll('.std-doc-download-action')];
            const origHtmls = btns.map(btn => btn.innerHTML);
            btns.forEach(btn => {
                btn.disabled = true;
                btn.classList.add('opacity-75');
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Generating PDF…</span>';
            });

            const filename = getStdDocPdfFilename();
            const orientation = getStdDocPdfOrientation();
            const page = getStdDocPageSize(orientation);
            const isLandscape = orientation !== 'portrait';
            let holder = null;

            try {
                if (typeof html2pdf === 'undefined') {
                    throw new Error('html2pdf unavailable');
                }

                const built = buildStdDocExportNode(paper, orientation);
                holder = built.holder;

                await html2pdf().set({
                    margin: 0.5,
                    filename,
                    pagebreak: { mode: ['css', 'legacy'], avoid: ['.std-doc-wi-step', '.std-doc-table', 'tr', '.std-doc-header-grid'] },
                    image: { type: 'jpeg', quality: 0.97 },
                    html2canvas: {
                        scale: 2,
                        useCORS: true,
                        logging: false,
                        backgroundColor: '#ffffff',
                        windowWidth: Math.round(page.widthIn * 96),
                        windowHeight: Math.round(page.heightIn * 96)
                    },
                    jsPDF: { unit: 'in', format: 'letter', orientation: isLandscape ? 'landscape' : 'portrait' }
                }).from(built.exportNode).save();

                showToast('PDF saved — check Downloads or Files');
            } catch (err) {
                console.warn('TimeTrack PDF download fallback:', err);
                if (typeof html2pdf === 'undefined') {
                    showToast('PDF library unavailable — opening print dialog', 'info');
                }
                fallbackPrintStandardizationDocument(orientation);
            } finally {
                if (holder?.parentNode) holder.parentNode.removeChild(holder);
                btns.forEach((btn, i) => {
                    btn.disabled = false;
                    btn.classList.remove('opacity-75');
                    if (origHtmls[i]) btn.innerHTML = origHtmls[i];
                });
            }
        }