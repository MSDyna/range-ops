(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  let editingQualificationId = null;
  let editingStageIndex = -1;
  let draftStages = [];

  function makeId(prefix) {
    if (window.crypto?.randomUUID) return prefix + "-" + window.crypto.randomUUID();
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }

  function save() {
    return saveCourseData();
  }

  function exportFile(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function safeFilename(value) {
    return String(value || "qualification").trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "qualification";
  }

  function normalizeQualification(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    if (typeof value.name !== "string" || !value.name.trim() || !Array.isArray(value.stages)) return null;
    const stages = [];
    for (const stage of value.stages) {
      if (!stage || typeof stage !== "object" || Array.isArray(stage)) return null;
      const title = typeof stage.title === "string" ? stage.title.trim().slice(0, 100) : "";
      const description = typeof stage.description === "string" ? stage.description.slice(0, 2400) : "";
      let parSeconds = null;
      if (stage.parSeconds !== null && stage.parSeconds !== undefined && stage.parSeconds !== "") {
        parSeconds = Number(stage.parSeconds);
        if (!Number.isFinite(parSeconds) || parSeconds < 0 || parSeconds > 999.99) return null;
      }
      stages.push({ id: makeId("stage"), title: title || "Stage " + (stages.length + 1), description, parSeconds });
    }
    return {
      id: makeId("qualification"),
      name: value.name.trim().slice(0, 100),
      rounds: typeof value.rounds === "string" ? value.rounds.slice(0, 120) : "",
      standard: typeof value.standard === "string" ? value.standard.slice(0, 600) : "",
      stages
    };
  }

  function getImportedQualifications(parsed) {
    if (Array.isArray(parsed)) return parsed;
    if (!parsed || typeof parsed !== "object") return [];
    if (Number(parsed.formatVersion || 1) > 1) return [];
    if (Array.isArray(parsed.qualifications)) return parsed.qualifications;
    if (parsed.qualification && typeof parsed.qualification === "object") return [parsed.qualification];
    return [];
  }

  function openQualificationEditor(course = null) {
    editingQualificationId = course?.id || null;
    $("qualificationEditorHeading").textContent = course ? "Edit Qualification" : "Create Qualification";
    $("qualificationName").value = course?.name || "";
    $("qualificationRounds").value = course?.rounds || "";
    $("qualificationStandard").value = course?.standard || "";
    draftStages = (course?.stages || []).map(stage => ({
      id: stage.id || makeId("stage"),
      title: stage.title || "",
      description: stage.description || "",
      parSeconds: stage.parSeconds == null ? "" : Number(stage.parSeconds).toFixed(2)
    }));
    renderDraftStages();
    show("qualificationEditor");
  }

  function renderDraftStages() {
    const root = $("qualificationDraftStages");
    if (!root) return;
    root.replaceChildren();
    if (!draftStages.length) {
      const empty = document.createElement("p");
      empty.className = "tiny muted qualification-stage-empty";
      empty.textContent = "No stages added yet.";
      root.append(empty);
      return;
    }
    draftStages.forEach((stage, index) => {
      const card = document.createElement("article");
      card.className = "qualification-draft-stage";
      const heading = document.createElement("div");
      heading.className = "qualification-draft-stage-heading";
      const title = document.createElement("strong");
      title.textContent = "Stage " + (index + 1);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary danger";
      remove.textContent = "Remove";
      remove.addEventListener("click", () => {
        draftStages.splice(index, 1);
        renderDraftStages();
      });
      heading.append(title, remove);
      const nameLabel = document.createElement("label");
      nameLabel.textContent = "Stage Name";
      const name = document.createElement("input");
      name.type = "text";
      name.maxLength = 100;
      name.required = true;
      name.placeholder = "Enter stage name";
      name.value = stage.title;
      name.addEventListener("input", () => { stage.title = name.value; });
      nameLabel.append(name);
      const descriptionLabel = document.createElement("label");
      descriptionLabel.textContent = "Stage Description";
      const description = document.createElement("textarea");
      description.rows = 3;
      description.maxLength = 2400;
      description.placeholder = "Optional stage briefing or notes";
      description.value = stage.description;
      description.addEventListener("input", () => { stage.description = description.value; });
      descriptionLabel.append(description);
      const durationLabel = document.createElement("label");
      durationLabel.textContent = "Countdown Duration (seconds)";
      const duration = document.createElement("input");
      duration.type = "text";
      duration.inputMode = "decimal";
      duration.maxLength = 6;
      duration.placeholder = "00.00";
      duration.value = stage.parSeconds;
      duration.setAttribute("aria-label", "Stage " + (index + 1) + " countdown duration in seconds and hundredths");
      duration.addEventListener("input", () => { stage.parSeconds = duration.value; });
      durationLabel.append(duration);
      card.append(heading, nameLabel, descriptionLabel, durationLabel);
      root.append(card);
    });
  }

  $("qualificationAddStage")?.addEventListener("click", () => {
    draftStages.push({ id: makeId("stage"), title: "", description: "", parSeconds: "" });
    renderDraftStages();
    const inputs = $("qualificationDraftStages")?.querySelectorAll("input");
    inputs?.[inputs.length - 2]?.focus();
  });

  function openStageEditor(stage = null, index = -1) {
    editingStageIndex = index;
    $("stageEditorHeading").textContent = stage ? "Edit Stage" : "Add Stage";
    $("stageName").value = stage?.title || "";
    $("stageDescription").value = stage?.description || "";
    $("stageParSeconds").value = stage?.parSeconds == null ? "" : Number(stage.parSeconds).toFixed(2);
    show("stageEditor");
  }

  $("addQualification")?.addEventListener("click", () => openQualificationEditor());
  $("editQualification")?.addEventListener("click", () => {
    if (activeCourse) openQualificationEditor(activeCourse);
  });
  $("addStage")?.addEventListener("click", () => {
    if (activeCourse) openStageEditor();
  });
  $("editStage")?.addEventListener("click", () => {
    const stage = activeCourse?.stages?.[activeStageIndex];
    if (stage) openStageEditor(stage, activeStageIndex);
  });

  $("qualificationEditorCancel")?.addEventListener("click", () => show(activeCourse ? "courseDetail" : "courseList", "replace"));
  $("qualificationFormCancel")?.addEventListener("click", () => show(activeCourse ? "courseDetail" : "courseList", "replace"));
  $("stageEditorCancel")?.addEventListener("click", () => show("courseDetail", "replace"));
  $("stageFormCancel")?.addEventListener("click", () => show("courseDetail", "replace"));

  $("qualificationForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const values = {
      name: $("qualificationName").value.trim(),
      rounds: $("qualificationRounds").value.trim(),
      standard: $("qualificationStandard").value.trim()
    };
    if (!values.name) return;
    const stages = [];
    for (let index = 0; index < draftStages.length; index++) {
      const draft = draftStages[index];
      const title = String(draft.title || "").trim();
      const rawDuration = String(draft.parSeconds ?? "").trim();
      const parSeconds = rawDuration === "" ? null : Number(rawDuration);
      if (!title) {
        alert("Enter a name for Stage " + (index + 1) + ".");
        return;
      }
      if (parSeconds !== null && (!/^\\d{1,3}(?:\\.\\d{1,2})?$/.test(rawDuration) || !Number.isFinite(parSeconds) || parSeconds <= 0 || parSeconds > 999.99)) {
        alert("Enter a valid countdown for Stage " + (index + 1) + " in 00.00 seconds format.");
        return;
      }
      stages.push({ id: draft.id || makeId("stage"), title: title.slice(0, 100), description: String(draft.description || "").slice(0, 2400), parSeconds });
    }
    let course;
    const previous = editingQualificationId ? courses.find(item => item.id === editingQualificationId) : null;
    const previousValues = previous ? { name: previous.name, rounds: previous.rounds, standard: previous.standard } : null;
    if (editingQualificationId) {
      course = previous;
      if (!course) return;
      Object.assign(course, values, { stages });
    } else {
      course = { id: makeId("qualification"), ...values, stages };
      courses.push(course);
    }
    if (!save()) {
      if (editingQualificationId) {
        Object.assign(course, previousValues);
      } else {
        courses.pop();
      }
      return;
    }
    renderCourses();
    openCourse(course);
  });

  $("stageForm")?.addEventListener("submit", event => {
    event.preventDefault();
    if (!activeCourse) return;
    const rawDuration = $("stageParSeconds").value.trim();
    const parSeconds = rawDuration === "" ? null : Number(rawDuration);
    if (parSeconds !== null && (!/^\\d{1,3}(?:\\.\\d{1,2})?$/.test(rawDuration) || !Number.isFinite(parSeconds) || parSeconds <= 0 || parSeconds > 999.99)) {
      alert("Enter a countdown from 0.01 to 999.99 seconds in 00.00 format, or leave it blank.");
      return;
    }
    const stage = {
      id: editingStageIndex >= 0 ? (activeCourse.stages[editingStageIndex]?.id || makeId("stage")) : makeId("stage"),
      title: $("stageName").value.trim(),
      description: $("stageDescription").value.trim(),
      parSeconds
    };
    if (!stage.title) return;
    if (!Array.isArray(activeCourse.stages)) activeCourse.stages = [];
    const previousStages = activeCourse.stages.slice();
    if (editingStageIndex >= 0) activeCourse.stages[editingStageIndex] = stage;
    else activeCourse.stages.push(stage);
    if (!save()) {
      activeCourse.stages = previousStages;
      return;
    }
    renderStages();
    const index = activeCourse.stages.indexOf(stage);
    openStage(stage, index);
  });

  $("deleteQualification")?.addEventListener("click", () => {
    if (!activeCourse || !confirm("Delete this qualification and all of its stages? This cannot be undone unless you exported a copy.")) return;
    const previousCourses = courses;
    courses = courses.filter(item => item.id !== activeCourse.id);
    if (!save()) {
      courses = previousCourses;
      return;
    }
    activeCourse = null;
    activeCourseIndex = -1;
    activeStageIndex = 0;
    renderCourses();
    show("courseList", "replace");
  });

  $("deleteStage")?.addEventListener("click", () => {
    if (!activeCourse?.stages?.[activeStageIndex]) return;
    if (!confirm("Delete this stage?")) return;
    const previousStages = activeCourse.stages.slice();
    activeCourse.stages.splice(activeStageIndex, 1);
    if (!save()) {
      activeCourse.stages = previousStages;
      return;
    }
    activeStageIndex = 0;
    renderStages();
    show("courseDetail", "replace");
  });

  function exportQualification(course) {
    if (!course) return;
    const payload = {
      app: "Range Ops",
      type: "qualification",
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      qualification: {
        name: course.name,
        rounds: course.rounds || "",
        standard: course.standard || "",
        stages: (course.stages || []).map(stage => ({
          title: stage.title || "",
          description: stage.description || "",
          parSeconds: stage.parSeconds == null ? null : Number(stage.parSeconds)
        }))
      }
    };
    exportFile(payload, safeFilename(course.name) + ".fieldops");
  }

  $("exportQualification")?.addEventListener("click", () => exportQualification(activeCourse));
  $("exportQualifications")?.addEventListener("click", () => {
    if (!courses.length) {
      alert("There are no qualifications to export yet.");
      return;
    }
    const payload = {
      app: "Range Ops",
      type: "qualification-library",
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      qualifications: courses.map(course => ({
        name: course.name,
        rounds: course.rounds || "",
        standard: course.standard || "",
        stages: (course.stages || []).map(stage => ({
          title: stage.title || "",
          description: stage.description || "",
          parSeconds: stage.parSeconds == null ? null : Number(stage.parSeconds)
        }))
      }))
    };
    exportFile(payload, "range-ops-qualification-library.fieldops");
  });

  $("importQualifications")?.addEventListener("click", () => $("qualificationImportFile")?.click());
  $("qualificationImportFile")?.addEventListener("change", async event => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const imported = [];
    let invalidFiles = 0;
    for (const file of files) {
      try {
        const parsed = JSON.parse(await file.text());
        const candidates = getImportedQualifications(parsed);
        if (!candidates.length) {
          invalidFiles++;
          continue;
        }
        const normalized = candidates.map(normalizeQualification);
        if (normalized.some(item => !item)) {
          invalidFiles++;
          continue;
        }
        imported.push(...normalized);
      } catch (_) {
        invalidFiles++;
      }
    }
    event.target.value = "";
    if (!imported.length) {
      alert("No valid Range Ops qualification data was found. Check that you selected a .fieldops or compatible JSON export.");
      return;
    }
    const duplicateNames = imported.filter(item => courses.some(existing => existing.name.toLowerCase() === item.name.toLowerCase())).length;
    const message = "Import " + imported.length + " qualification" + (imported.length === 1 ? "" : "s") +
      " into this device? Existing qualifications will be kept." +
      (duplicateNames ? "\n\n" + duplicateNames + " imported item(s) have names that already exist." : "") +
      (invalidFiles ? "\n\n" + invalidFiles + " file(s) could not be imported and will be skipped." : "");
    if (!confirm(message)) return;
    const previousCourses = courses;
    courses = [...courses, ...imported];
    if (!save()) {
      courses = previousCourses;
      return;
    }
    renderCourses();
    show("courseList", "replace");
    alert("Imported " + imported.length + " qualification" + (imported.length === 1 ? "" : "s") + ".");
  });

  // Keep course and stage navigation controls synchronized with the active record.
  document.getElementById("backCourses")?.addEventListener("click", () => {
    activeCourse = null;
    activeCourseIndex = -1;
    show("courseList", "replace");
  });

})();