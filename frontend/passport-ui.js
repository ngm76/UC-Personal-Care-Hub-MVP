    function showToast(message, type = 'dark') {
      const container = document.getElementById('toastContainer');
      const isError=type==="error"||/failed|could not|unable|invalid|unavailable|choose a distinct/i.test(message);
      const bg=isError?"toast-error":type==="success"?"toast-success":"toast-info";
      container.innerHTML = `
        <div class="${bg} text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-fade-up">
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="${isError?'M12 8v5m0 3h.01':type==='success'?'M5 13l4 4L19 7':'M12 7v.01M12 11v6'}"/></svg>
          <span>${escapeHtml(message)}</span>
        </div>
      `;
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => {
        container.innerHTML = '';
      }, 2800);
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function copyToClipboard(text, successMsg = 'Copied to clipboard') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        if (!document.execCommand('copy')) throw Error('Copy unavailable');
        showToast(successMsg, 'success');
      } catch (e) {
        showToast('Unable to copy automatically');
      }
      document.body.removeChild(ta);
    }

    function openModal(id) {
      document.getElementById(id).classList.remove('hidden');
    }
    function closeModal(id) {
      document.getElementById(id).classList.add('hidden');
    }

    let sheetReturnFocus=null;
    function openInAppModal(html) {
      const backdrop = document.getElementById('inAppModalBackdrop');
      const content = document.getElementById('inAppModalContent');
      if(backdrop.classList.contains("hidden"))sheetReturnFocus=document.activeElement;
      content.innerHTML = html;
      const heading=content.querySelector('h1,h2,h3');
      if(heading){heading.id="active-dialog-title";heading.tabIndex=-1;content.setAttribute("aria-labelledby",heading.id);}
      else content.removeAttribute("aria-labelledby");
      const existing=content.querySelector('button[onclick="closeInAppModal()"] svg');
      if(existing){existing.closest("button").classList.add("icon-action");existing.closest("button").setAttribute("aria-label","Close dialog");}
      else {const toolbar=document.createElement("div");toolbar.className="sheet-tools";const close=document.createElement("button");close.type="button";close.className="sheet-close icon-action";close.setAttribute("aria-label","Close dialog");close.textContent="×";close.onclick=closeInAppModal;toolbar.append(close);content.prepend(toolbar);}
      backdrop.classList.remove('hidden');
      content.scrollTop=0;
      document.body.classList.add("sheet-open");
      (heading||content.querySelector("button"))?.focus({preventScroll:true});
    }

    function closeInAppModal() {
      const backdrop=document.getElementById('inAppModalBackdrop');
      const wasOpen=!backdrop.classList.contains('hidden');
      backdrop.classList.add('hidden');
      document.body.classList.remove("sheet-open");
      if(wasOpen){if(sheetReturnFocus?.isConnected)sheetReturnFocus.focus({preventScroll:true});sheetReturnFocus=null;}
    }

    document.addEventListener('keydown',e=>{
      if(document.getElementById('inAppModalBackdrop').classList.contains('hidden'))return;
      if(e.key==='Escape'){e.preventDefault();closeInAppModal();return;}
      if(e.key!=='Tab')return;
      const controls=[...document.getElementById('inAppModalContent').querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);
      if(!controls.length){e.preventDefault();return;}
      const first=controls[0],last=controls.at(-1);
      if(e.shiftKey&&(document.activeElement===first||!controls.includes(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(document.activeElement===last||!controls.includes(document.activeElement))){e.preventDefault();first.focus();}
    });
    // Close in-app modal when clicking backdrop
    document.getElementById('inAppModalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'inAppModalBackdrop') closeInAppModal();
    });

    function toggleEvaluatorNav() {
      const nav = document.getElementById('evaluatorNavPills');
      const chev = document.getElementById('evalNavChevron');
      nav.classList.toggle('hidden');
      nav.classList.toggle('flex');
      chev.classList.toggle('rotate-180');
    }

    function updateEvaluatorPills() {
      document.querySelectorAll('.eval-pill').forEach(btn => {
        const target = btn.getAttribute('data-jump');
        if (target === state.activeScreen) {
          btn.className = 'eval-pill px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#111111] text-white transition-colors';
        } else {
          btn.className = 'eval-pill px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-[#59606B] hover:bg-gray-200 transition-colors';
        }
      });
    }

    // -----------------------------------------------------------------------
    // 4. SCREEN 1: COMPLETED SERVICE REPORT
    // -----------------------------------------------------------------------
    function renderScreenReport() {
      const d = state.draftReport;
      return `
        <!-- Top App Bar -->
        <div class="sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3.5 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold tracking-tight text-[#111111]">My Care</span>
            <span class="text-gray-300">|</span>
            <span class="text-xs font-medium text-[#59606B]">Service report</span>
          </div>
          <button onclick="navigateTo('centre')" class="text-xs font-semibold text-[#111111] hover:underline flex items-center gap-1">
            <span>Care Centre</span>
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
          </button>
        </div>

        <div class="p-4 space-y-4 pb-8 animate-fade-up">
          <!-- Title & Job Pill -->
          <div>
            <h1 class="text-xl font-bold text-[#111111] font-display tracking-tight">Completed service report</h1>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-[#59606B]">
                Fictional completed job ${d.example?" · Living room AC · 11 Dec 2026":""}
              </span>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#0F7B52] border border-[#0F7B52]/20 text-[11px] font-semibold">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                ${d.edited ? "Customer-edited draft" : "Simulated report"}
              </span>
            </div>
          </div>

          <!-- Collapsible Service notes -->
          <div class="bg-white rounded-2xl border border-[#4F46E5]/25 overflow-hidden shadow-xs">
            <button onclick="toggleAiSimulator()" class="w-full px-4 py-3 flex items-center justify-between bg-[#4F46E5]/[0.04] hover:bg-[#4F46E5]/[0.07] transition-colors text-left">
              <div class="flex items-center gap-2">
                <span class="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#4F46E5]/10 text-[#4F46E5]">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"/></svg>
                </span>
                <div>
                  <p class="text-xs font-semibold text-[#111111]">Service notes</p>
                  <p class="text-[11px] text-[#59606B]">Review the work recorded for this visit</p>
                </div>
              </div>
              <svg class="w-4 h-4 text-[#4F46E5] transition-transform ${state.showAiSimulator ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
            </button>

            ${state.showAiSimulator ? `
              <div class="p-4 border-t border-gray-100 space-y-3 bg-white">
                <label class="block text-[11px] font-semibold uppercase tracking-wider text-[#59606B]">Fictional visit notes</label>
                <textarea id="rawNotesInput" maxlength="1200" oninput="state.draftReport.rawNotes=this.value;state.draftReport.generated=false;revision++" rows="3" class="w-full rounded-xl border border-gray-200 p-3 text-xs text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]">${escapeHtml(d.rawNotes)}</textarea>
                <button id="btnDraftAi" onclick="runAiReportDrafter()" class="w-full py-2.5 px-3 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"/></svg>
                  <span>Draft Structured Report with AI</span>
                </button>
                <p class="text-[11px] text-[#59606B]">AI structures notes & flags missing details. Review the draft before saving.</p>
              </div>
            ` : ''}
          </div>

          <!-- Structured Report Card -->
          <div class="bg-white rounded-2xl border border-gray-200 p-4 space-y-4 shadow-xs">
            <div class="flex items-center justify-between border-b border-gray-100 pb-2.5">
              <span class="text-xs font-semibold text-[#111111]">Structured service details</span>
              <button ${d.generated?"":"disabled"} onclick="toggleEditReport()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${state.editingReport ? 'bg-[#111111] text-white' : 'bg-gray-100 text-[#111111] hover:bg-gray-200'} transition-colors">
                ${state.editingReport ? 'Done editing' : 'Edit'}
              </button>
            </div>

            ${state.editingReport ? `
              <!-- Editable Fields -->
              <div class="space-y-3">
                <div>
                  <label class="block text-[11px] font-semibold text-[#59606B] mb-1">Work performed</label>
                  <textarea maxlength="1200" id="editWork" rows="2" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#111111]">${escapeHtml(d.workPerformed)}</textarea>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-[#59606B] mb-1">Parts recorded</label>
                  <input maxlength="1200" id="editParts" type="text" value="${escapeHtml(d.partsRecorded)}" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#111111]" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-[#59606B] mb-1">Warranty status</label>
                  <input maxlength="1200" id="editWarranty" type="text" value="${escapeHtml(d.warrantyStatus)}" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#111111]" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-[#59606B] mb-1">Professional notes</label>
                  <textarea maxlength="1200" id="editNotes" rows="2" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#111111]">${escapeHtml(d.professionalNotes)}</textarea>
                </div>
              </div>
            ` : `
              <!-- Read-only Structured View -->
              <div class="space-y-3.5">
                <div>
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-[#59606B]">Work performed</p>
                  <p class="text-sm text-[#111111] mt-1 leading-relaxed">${escapeHtml(d.workPerformed)}</p>
                </div>

                <div class="pt-2.5 border-t border-gray-100">
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-[#59606B]">Parts and warranty</p>
                  <p class="text-sm text-[#111111] mt-1">${escapeHtml(d.partsRecorded)}</p>
                  <div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#B45309]/25 text-[#B45309] text-xs font-medium">
                    <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
                    <span>${escapeHtml(d.warrantyStatus)}</span>
                  </div>
                </div>

                <div class="pt-2.5 border-t border-gray-100">
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-[#59606B]">Professional notes</p>
                  <p class="text-sm text-[#111111] mt-1 leading-relaxed">${escapeHtml(d.professionalNotes)}</p>
                </div>
              </div>
            `}
          </div>

          <!-- Honesty / Safety Callout -->
          <div class="rounded-xl bg-white border border-gray-200 px-3.5 py-3 flex items-start gap-2.5">
            <svg class="w-4 h-4 text-[#59606B] shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <p class="text-xs text-[#59606B] leading-relaxed">
              <strong class="text-[#111111] font-semibold">Last observed condition is not a current diagnosis.</strong> Details reflect only what was observed at the end of this visit.
            </p>
          </div>

          <details class="visit-fields" ${d.example?"":"open"}><summary>Visit details</summary><label class="block text-xs font-semibold">Care profile name<input id="profileName" maxlength="80" value="${escapeHtml(d.name)}" placeholder="e.g. Laundry washer" oninput="state.draftReport.name=this.value" class="w-full p-2 border rounded-lg"></label>
<label class="block text-xs">Service date<input id="reportDate" type="date" required value="${escapeHtml(d.date)}" oninput="state.draftReport.date=this.value" class="w-full p-2 border rounded-lg"></label>
</details>
${d.example?'<label class="block text-xs"><input type="checkbox" id="includeHistory"> Include two fictional earlier visits in this timeline</label>':""}
<label class="block text-xs"><input type="checkbox" id="confirmed"> I reviewed this fictional report.</label>
          <div class="space-y-2.5 pt-1">
            <button onclick="saveReportToCareCentre()" class="w-full py-3.5 px-4 rounded-xl bg-[#111111] hover:bg-black/85 text-white text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
              <span>Save to My Care Centre</span>
            </button>
            <button onclick="viewWithoutSaving()" class="w-full py-2.5 px-4 rounded-xl bg-transparent hover:bg-gray-200/60 text-[#111111] text-xs font-semibold transition-colors">
              View report without saving
            </button>
            <p class="text-center text-[11px] text-[#59606B]">Optional enrolment · You control what is saved.</p>
          </div>
        </div>
      `;
    }

    function addCareMenu(){
      openInAppModal('<article class="hub-report"><h2>Add to My Care</h2><p>Keep track of a past service or create a care item for future use.</p><div class="add-choices"><button class="primary" onclick="openAddExternalModal(null)">Add external record</button><button class="light" onclick="editAppliance()">Add care item</button></div></article>');
    }
    function savedReportTitle(p,r){
      return r.details?.category||familyOptions.find(o=>o.id===r.catalogueId)?.title||careName(p);
    }
    function savedRecordMeta(r){
      return escapeHtml(r.date||"Date unknown")+' · '+escapeHtml(r.source==="External customer record"?"Customer-reported external visit":r.source);
    }
    function recordedWarranty(r){return r.warrantyFlag&&!/^(not documented|not confirmed|warranty terms: not confirmed)/i.test(r.warrantyFlag);}
    function viewSavedReport(profileId,recordId){
      const p=state.appliances[profileId],r=p?.records.find(v=>v.id===recordId);
      if(!r)return;
      const personal=careKind(p)==="personal";
      const observation=r.details?.finding||r.details?.fields?.["Professional observation"];
      const guidance=r.details?.guidance;
      openInAppModal('<article class="hub-report saved-report"><h2>'+escapeHtml(savedReportTitle(p,r))+'</h2><p class="small">'+savedRecordMeta(r)+'</p><section class="report-panel"><h3>Work recorded</h3><p>'+escapeHtml(r.workPerformed)+'</p>'+(observation?'<h3>Observation</h3><p>'+escapeHtml(observation)+'</p>':'')+(!personal&&r.partsRecorded&&!/^(not documented|unknown)/i.test(r.partsRecorded)?'<h3>Parts or materials</h3><p>'+escapeHtml(r.partsRecorded)+'</p>':'')+'</section>'+
        (recordedWarranty(r)||r.expires?'<section class="report-panel"><h3>Recorded warranty</h3><p>'+escapeHtml(r.warrantyFlag)+(r.expires?' · Recorded expiry '+escapeHtml(r.expires):'')+'</p><small>Check applicability with the original provider.</small></section>':'')+
        (guidance&&!/^not documented/i.test(guidance)?'<section class="report-panel"><h3>Follow-up guidance</h3><p>'+escapeHtml(guidance)+'</p></section>':'')+
        '<details><summary>Additional information</summary>'+(r.details?reportDetails(r):'')+(r.notes?'<p>'+escapeHtml(r.notes)+'</p>':'')+(!recordedWarranty(r)&&!personal?'<p>Warranty terms were not confirmed.</p>':'')+'</details><button class="primary" onclick="editHubPlan(\''+p.id+'\')">Plan care</button></article>');
    }
    function renderScreenCentre() {
      const profiles=Object.values(state.appliances),upcoming=upcomingProfiles(profiles);
      const groups=[["asset","Appliances & home assets"],["space","Home areas"],["personal","Personal care"],["project","Home improvement projects"]];
      const recent=profiles.flatMap(p=>p.records.map(r=>({p,r}))).sort((a,b)=>(b.r.date||"").localeCompare(a.r.date||"")).slice(0,3);
      const guidance=profiles.map(documentedGuidance).filter(Boolean);
      const item=p=>'<article class="care-item saved-item"><button class="care-item-main" onclick="navigateTo(\'history\',\''+p.id+'\')">'+careMark(careKind(p))+'<span class="item-copy"><b>'+escapeHtml(careName(p))+'</b><small>'+p.records.length+' '+(p.records.length===1?'record':'records')+(p.records.length?' · '+escapeHtml(p.records[0]?.date||"Date unknown"):'')+'</small></span><span aria-hidden="true">›</span></button><button class="icon-action rename-item" aria-label="Rename or manage care item" onclick="editAppliance(\''+p.id+'\')">⋯</button></article>';
      const groupHtml=groups.filter(([kind])=>profiles.some(p=>careKind(p)===kind)).map(([kind,title])=>'<h3 class="care-group-title">'+title+'</h3>'+profiles.filter(p=>careKind(p)===kind).map(item).join("")).join("");
      return '<div class="care-centre"><div class="care-page-heading"><div><h1 class="care-heading">My Care</h1><p class="small">Your home and personal care</p></div><button class="primary" onclick="addCareMenu()">+ Add</button></div>'+
        '<section class="care-section"><h2>Upcoming care</h2>'+(upcoming.length?upcoming.map(planLine).join(""):'<p class="hub-empty">No upcoming dates. Set a reminder or plan from a saved care item.</p>')+'</section>'+
        (guidance.length?'<section class="care-section"><h2>From your saved reports</h2>'+guidance.slice(0,2).join("")+(guidance.length>2?'<details><summary>More follow-up guidance</summary>'+guidance.slice(2).join("")+'</details>':'')+'</section>':'')+
        '<section class="care-section"><h2>Saved care items</h2>'+(profiles.length?groupHtml:'<p class="hub-empty">Add a care item or save a service report to get started.</p>')+'<button class="hub-row" onclick="location.hash=\'#care/personal\'">'+careMark("personal")+'<span class="row-copy"><b>Salon and grooming preferences</b><small>'+state.personalCarePreferences.length+' saved preferences</small></span> ›</button></section>'+
        '<section class="care-section"><h2>Recent service history</h2>'+(recent.length?recent.map(({p,r})=>'<button class="hub-row" onclick="viewSavedReport(\''+p.id+'\',\''+r.id+'\')">'+careMark("report")+'<span class="row-copy"><b>'+escapeHtml(savedReportTitle(p,r))+'</b><small>'+savedRecordMeta(r)+'</small></span> ›</button>').join(""):'<p class="small">Your saved reports will appear here.</p>')+'</section>'+
        '<details class="care-secondary"><summary>More care options</summary><button class="light" onclick="navigateTo(\'report\')">Open service report</button><button class="light" onclick="openExportModal()">Export Summary</button><button class="danger" onclick="resetDemoData()">Delete all local data</button></details></div>';
    }
    function renderScreenHistory() {
      const appliance=state.appliances[state.selectedApplianceId];
      const summaryText=state.aiHistorySummary[appliance.id]||"Select records to review a summary.";
      const id=appliance.id,count=appliance.records.length;
      return '<div class="history-page"><button class="history-back light" onclick="navigateTo(\'centre\')">My Care</button><div class="care-page-heading history-heading">'+careMark(careKind(appliance))+'<div><h1>'+escapeHtml(careName(appliance))+'</h1><p class="small">'+count+' saved '+(count===1?'visit':'visits')+'</p></div></div>'+
        '<div class="history-actions"><button class="light" onclick="editHubPlan(\''+id+'\')">Plan care</button><details class="action-menu"><summary aria-label="More care actions">⋯</summary><div class="menu-actions"><button class="light" onclick="editAppliance(\''+id+'\')">Rename or manage</button><button class="light" onclick="openAddExternalModal(\''+id+'\')">Add external record</button></div></details></div>'+
        (count?'<section class="care-section history-list"><h2>Service history</h2>'+appliance.records.map(rec=>'<article class="care-item visit-card"><div class="visit-heading"><div><h3>'+escapeHtml(savedReportTitle(appliance,rec))+'</h3><p class="small">'+savedRecordMeta(rec)+'</p></div><details class="action-menu"><summary aria-label="More record actions">⋯</summary><div class="menu-actions"><button class="light" onclick="editRecord(\''+id+'\',\''+rec.id+'\')">Edit</button><button class="danger" onclick="removeRecord(\''+id+'\',\''+rec.id+'\')">Remove</button></div></details></div><p class="visit-excerpt">'+escapeHtml(rec.workPerformed)+'</p>'+
          (recordedWarranty(rec)?'<p class="small visit-note">Recorded warranty information</p>':'')+(rec.details?.guidance&&!/^not documented/i.test(rec.details.guidance)?'<p class="small visit-note">Follow-up guidance available</p>':'')+
          '<button class="light report-link" onclick="viewSavedReport(\''+id+'\',\''+rec.id+'\')">View report</button><label class="visit-permission"><input class="visit-selection" type="checkbox" '+(selection.has(rec.id)?"checked":"")+' onchange="selectRecord(\''+rec.id+'\',this.checked)"> Let the assistant use this service record</label></article>').join("")+
          '</section><section class="hub-card history-consent"><h2>Ask AI</h2><p class="small">Use only the visits you choose, or explicitly ask about the latest saved visits.</p><button class="primary" onclick="navigateTo(\'assistant\',\''+id+'\')">'+(selection.size?"Ask about this history":count>8?"Ask about latest 8 visits":"Ask about all "+count+" visits")+'</button><details'+(state.aiHistorySummary[id]?" open":"")+'><summary>Selected visit summary</summary><p>'+escapeHtml(summaryText)+'</p><button id="btnRefreshSummary" class="light" onclick="refreshAiHistorySummary(\''+id+'\')">Refresh selected</button></details></section>':
          '<section class="hub-card"><h2>No service record added</h2><p class="small">Save a report or add a visit from another provider.</p><button class="primary" onclick="openAddExternalModal(\''+id+'\')">Add external record</button></section>')+'</div>';
    }

    function openAddExternalModal(defaultApplianceId = state.selectedApplianceId) {
      openInAppModal(`
        <div class="p-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white">
          <div>
            <h3 class="text-sm font-bold text-[#111111]">Add external record</h3>
            <p class="text-[11px] text-[#59606B]">Saved separately as customer-reported (not UC-verified)</p>
          </div>
          <button onclick="closeInAppModal()" class="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form onsubmit="submitExternalRecord(event)" class="p-4 space-y-3">
          <p>Describe what happened. Keep names, addresses and contact details out.</p><label for="externalNotes">Describe the past service</label><textarea id="externalNotes" maxlength="1200" rows="2" class="w-full border rounded-xl p-2.5"></textarea>
          <button type="button" onclick="draftExternal(this)" class="border rounded-xl p-2">Create editable draft</button><p id="extReview" hidden>Review your wording below. Dates, provider and warranty are optional and are never inferred.</p>
          <div>
            <label for="extAppliance" class="block text-[11px] font-semibold text-[#59606B] mb-1">Care item name</label>
<input id="extAppliance" list="knownProfiles" maxlength="80" required value="${escapeHtml(state.appliances[defaultApplianceId]?careName(state.appliances[defaultApplianceId]):'')}" class="w-full border rounded-xl p-2.5"><datalist id="knownProfiles">${Object.values(state.appliances).map(p=>'<option value="'+escapeHtml(careName(p))+'">').join('')}</datalist>
            <label for="extCategory">Service type (for a new care item)</label><select id="extCategory"><option value="">Keep existing type / not sure</option>${familyOptions.map(o=>`<option value="${o.id}">${escapeHtml(o.title)}</option>`).join("")}<option value="other">Other / unknown</option></select>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label for="extDate" class="block text-[11px] font-semibold text-[#59606B] mb-1">Service date (optional)</label>
              <input id="extDate" type="date"  class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111]" />
            </div>
            <div>
              <label for="extProvider" class="block text-[11px] font-semibold text-[#59606B] mb-1">Provider (optional)</label>
              <select id="extProvider" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs bg-white text-[#111111]">
                <option value="Unknown">Unknown</option><option value="Local technician">Local technician</option>
                <option value="Manufacturer">Manufacturer</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label for="extWork" class="block text-[11px] font-semibold text-[#59606B] mb-1">Your service notes (review and edit)</label>
            <textarea id="extWork" maxlength="1200" rows="2" required placeholder="e.g., Drain pipe cleared by local technician" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111]"></textarea>
          </div>
          <details><summary>Optional materials, warranty and other details</summary><div id="extMaterialsBlock">
            <label for="extParts" class="block text-[11px] font-semibold text-[#59606B] mb-1">Parts or materials (optional)</label>
            <input id="extParts" maxlength="1200" type="text" placeholder="e.g., No bill or warranty card" class="w-full rounded-xl border border-gray-200 p-2.5 text-xs text-[#111111]" />
          </div>
          <div id="extComponentBlock"><label for="extCovered">Covered appliance component (if documented)</label><select id="extCovered"><option>unknown</option><option>bearing</option><option>filter</option><option>pump</option><option>motor</option></select></div><label for="extExpires">Documented expiry (optional)</label><input type="date" id="extExpires"><label for="extWarranty">Warranty (optional)</label><input id="extWarranty" class="w-full border rounded-xl p-2.5" maxlength="1200"><label for="extNotes">Other notes (optional)</label><input id="extNotes" maxlength="1000" class="w-full border rounded-xl p-2.5"></details><div class="pt-1 flex gap-2">
            <button type="button" onclick="closeInAppModal()" class="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-[#59606B]">Cancel</button>
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold">Save record</button>
          </div>
        </form>
      `);
      $id("extCategory").addEventListener("change",updateExternalFormPresentation);
      $id("extAppliance").addEventListener("input",updateExternalFormPresentation);
      updateExternalFormPresentation();
    }

    function updateExternalFormPresentation(){
      const chosen=$id("extCategory")?.value;
      const name=$id("extAppliance")?.value.trim()||"";
      const known=Object.values(state.appliances).find(p=>p.name.toLowerCase()===name.toLowerCase()||careName(p).toLowerCase()===name.toLowerCase());
      const category=known?(known.category||categoryOf(known.name)):(chosen||categoryOf(name));
      const kind=known?careKind(known):familyOptions.find(o=>o.id===category)?.kind;
      $id("extComponentBlock").hidden=!["washer","purifier"].includes(category);
      $id("extMaterialsBlock").hidden=kind==="personal";
    }

    function renderPersonalCare() {
      const prefs = state.personalCarePreferences;
      return `
        <div class="p-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white">
          <div>
            <h3 class="text-sm font-bold text-[#111111]">Salon and grooming preferences</h3>
            <p class="text-[11px] text-[#59606B]">Optional · Edit or remove any detail</p>
          </div>
          <button aria-label="Back to My Care" onclick="navigateTo('centre')" class="icon-action">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
          </button>
        </div>
        <div class="p-4 space-y-3">
          <div class="space-y-2">
            ${prefs.length === 0 ? `<p class="text-xs text-[#59606B] italic">No preferences saved.</p>` : prefs.map((p, idx) => `
              <div class="flex items-center justify-between gap-2 bg-[#F7F7F9] rounded-xl px-3 py-2 border border-gray-200">
                <span class="text-xs text-[#111111]">${escapeHtml(p)}</span>
                <button onclick="removePreference(${idx})" class="danger">Remove</button>
              </div>
            `).join('')}
          </div>
          <button class="border rounded-xl p-2" onclick="startCareChat('personal')">Ask about my preferences</button><form onsubmit="addPreference(event)" class="flex gap-2 pt-1">
            <select id="newPrefInput" aria-label="Service preference"><option>Explain options first</option><option>Morning</option><option>Afternoon</option><option>Fragrance-free products</option></select>
            <button type="submit" class="px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold">Add</button>
          </form>
          <p class="text-[11px] text-[#59606B]">Preferences do not guarantee product or professional availability.</p>
        </div>
      `;
    }

    function addPreference(e) {
      e.preventDefault();
      const val = document.getElementById('newPrefInput').value.trim();
      if (!val) return;
      if(!commit(data=>data.personalCarePreferences.push(val)))return;
      render();
    }

    function removePreference(idx) {
      if(!commit(data=>data.personalCarePreferences.splice(idx,1)))return;
      render();
    }

    function openExportModal() {
      const exportObj = {
        exportedAt: new Date().toISOString(),
        appliances: state.appliances,
        personalCarePreferences: state.personalCarePreferences
      };
      const jsonStr = JSON.stringify(exportObj, null, 2);
      openInAppModal(`
        <div class="p-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white">
          <div>
            <h3 class="text-sm font-bold text-[#111111]">Export Care Centre Summary</h3>
            <p class="text-[11px] text-[#59606B]">Your session records in portable JSON</p>
          </div>
          <button onclick="closeInAppModal()" class="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="p-4 space-y-3">
          <pre id="exportPreview" class="bg-[#F7F7F9] border border-gray-200 rounded-xl p-3 text-[10px] text-[#111111] overflow-x-auto max-h-60">${escapeHtml(jsonStr)}</pre>
          <button onclick="copyToClipboard(document.getElementById('exportPreview').textContent, 'Summary copied')" class="w-full py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold">Copy JSON Summary</button>
        </div>
      `);
    }

    // Service Brief Modal (Screen 4)
    function render() {
      const root = document.getElementById('appRoot');
      $id("storageNotice").textContent=storageProblem;updateEvaluatorPills();
      if(state.activeScreen==='personal'){root.innerHTML=renderPersonalCare();}
      else if (state.activeScreen === 'report') {
        root.innerHTML = renderScreenReport();
      } else if (state.activeScreen === 'centre') {
        root.innerHTML = renderScreenCentre();
        // The grouped care centre now includes planning and management actions.
      } else if (state.activeScreen === 'washer-report') {
        root.innerHTML=washerReportView();
      } else if (state.activeScreen === 'history') {
        root.innerHTML = renderScreenHistory();
      }
    }


function jumpProfile(screen){
  const p=state.appliances[state.selectedApplianceId]||Object.values(state.appliances)[0];
  if(p)navigateTo(screen,p.id);
  else{navigateTo("centre");showToast("Save a report or add an external visit first.");}
}
render();
