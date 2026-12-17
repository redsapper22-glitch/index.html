(() => {
  const config = window.GRATITUDE_CONFIG || {};
  const setupNotice = document.querySelector("#setup-notice");
  const journalView = document.querySelector("#journal-view");
  const appMessage = document.querySelector("#app-message");
  const entryForm = document.querySelector("#entry-form");
  const entryMessage = document.querySelector("#entry-message");
  const entryContent = document.querySelector("#entry-content");
  const entryCount = document.querySelector("#entry-count");
  const entryList = document.querySelector("#entries-list");
  const entryTotal = document.querySelector("#entry-total");
  const nameInput = document.querySelector("#display-name");
  const saveButton = document.querySelector("#save-entry");
  const clearButton = document.querySelector("#clear-entries");

  const configured = Boolean(
    config.supabaseUrl &&
    config.supabaseAnonKey &&
    window.supabase
  );
  if (!configured) {
    setupNotice.hidden = false;
    return;
  }

  const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  journalView.hidden = false;
  saveButton.disabled = true;
  clearButton.disabled = true;
  const date = new Date().toISOString().slice(0, 10);
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "long", day: "numeric"
  }).format(new Date(`${date}T12:00:00`)) + " · UTC";
  const nextUtcMidnight = Date.parse(`${date}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
  window.setTimeout(() => window.location.reload(), nextUtcMidnight - Date.now() + 1000);

  function setMessage(element, text, isError = false) {
    element.textContent = text;
    element.classList.toggle("error", isError);
    if (element === appMessage) element.hidden = !text;
  }

  async function loadJournal() {
    const { data: entries, error: entriesError } = await client
      .from("entries")
      .select("id, user_id, content, created_at")
      .eq("entry_date", date)
      .order("created_at", { ascending: true });

    if (entriesError) {
      setMessage(entryMessage, `Could not load today’s entries: ${entriesError.message}`, true);
      return;
    }

    const userIds = [...new Set(entries.map(entry => entry.user_id))];
    let names = new Map();
    if (userIds.length) {
      const { data: profiles, error: profilesError } = await client
        .from("profiles")
        .select("id, display_name")
        .in("id", userIds);
      if (profilesError) {
        setMessage(entryMessage, `Could not load contributor names: ${profilesError.message}`, true);
        return;
      }
      names = new Map(profiles.map(profile => [profile.id, profile.display_name]));
    }

    entryList.replaceChildren();
    entryTotal.textContent = `${entries.length} ${entries.length === 1 ? "note" : "notes"}`;
    if (!entries.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "The page is still blank. Add the first little good thing from today.";
      entryList.append(empty);
      return;
    }

    for (const entry of entries) {
      const name = names.get(entry.user_id) || "A group member";
      const article = document.createElement("article");
      article.className = "entry-item";
      const header = document.createElement("div");
      header.className = "entry-item-header";
      const author = document.createElement("div");
      author.className = "entry-author";
      const avatar = document.createElement("span");
      avatar.className = "avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = name.trim().charAt(0) || "?";
      const authorName = document.createElement("span");
      authorName.textContent = name;
      author.append(avatar, authorName);
      const time = document.createElement("time");
      time.className = "entry-time";
      time.dateTime = entry.created_at;
      time.textContent = new Intl.DateTimeFormat(undefined, {
        hour: "numeric", minute: "2-digit"
      }).format(new Date(entry.created_at));
      header.append(author, time);
      const content = document.createElement("p");
      content.className = "entry-content";
      content.textContent = entry.content;
      article.append(header, content);
      entryList.append(article);
    }
  }

  async function loadProfile(user) {
    const { data: profile, error } = await client
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .single();
    if (error) {
      setMessage(entryMessage, `Could not load your profile: ${error.message}`, true);
      return;
    }
    nameInput.value = profile.display_name;
    const { data: ownEntry, error: entryError } = await client
      .from("entries")
      .select("content")
      .eq("user_id", user.id)
      .eq("entry_date", date)
      .maybeSingle();
    if (entryError) {
      setMessage(entryMessage, `Could not load your note: ${entryError.message}`, true);
      return;
    }
    entryContent.value = ownEntry?.content || "";
    updateCount();
    await loadJournal();
    saveButton.disabled = false;
    clearButton.disabled = false;
  }

  function updateCount() {
    entryCount.textContent = `${entryContent.value.length} / 1000`;
  }

  entryContent.addEventListener("input", updateCount);

  clearButton.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "Permanently delete every post in this journal? Anyone with the shared link can do this. This cannot be undone."
    );
    if (!confirmed) return;

    clearButton.disabled = true;
    saveButton.disabled = true;
    setMessage(entryMessage, "Clearing all posts…");
    const { error } = await client
      .from("entries")
      .delete()
      .not("id", "is", null);
    clearButton.disabled = false;
    saveButton.disabled = false;
    if (error) {
      setMessage(entryMessage, `Could not clear the posts: ${error.message}`, true);
      return;
    }

    entryContent.value = "";
    updateCount();
    setMessage(entryMessage, "All posts have been cleared.");
    await loadJournal();
  });

  entryForm.addEventListener("submit", async event => {
    event.preventDefault();
    saveButton.disabled = true;
    setMessage(entryMessage, "Saving your note…");
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError || !user) {
      saveButton.disabled = false;
      setMessage(entryMessage, "Your session has expired. Please sign in again.", true);
      return;
    }

    const displayName = nameInput.value.trim();
    const content = entryContent.value.trim();
    const { error: profileError } = await client
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", user.id);
    if (profileError) {
      saveButton.disabled = false;
      setMessage(entryMessage, `Could not save your name: ${profileError.message}`, true);
      return;
    }

    const { error } = await client
      .from("entries")
      .upsert(
        { user_id: user.id, entry_date: date, content },
        { onConflict: "user_id,entry_date" }
      );
    saveButton.disabled = false;
    if (error) {
      setMessage(entryMessage, `Could not save your note: ${error.message}`, true);
      return;
    }
    setMessage(entryMessage, "Your note is saved for today.");
    await loadJournal();
  });

  client.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      setMessage(appMessage, `Could not start the journal: ${error.message}`, true);
      return;
    }
    let user = data.session?.user;
    if (!user) {
      const { data: anonymousSession, error: signInError } = await client.auth.signInAnonymously();
      if (signInError || !anonymousSession.user) {
        setMessage(
          appMessage,
          `Could not open the journal automatically: ${signInError?.message || "No user session was created."}`,
          true
        );
        return;
      }
      user = anonymousSession.user;
    }
    setMessage(appMessage, "");
    await loadProfile(user);
  });
})();
