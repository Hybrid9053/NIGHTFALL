package me.ibrahybrid.nightfall.launcher.system

/**
 * Optional productivity & AI shortcuts. These are only package names: NIGHTFALL opens the apps
 * you already have. No API keys, accounts or network access are involved (the home screen never goes online).
 */
object Catalog {

    data class Known(val pkg: String, val name: String)
    data class Category(val id: String, val title: String, val folderName: String, val apps: List<Known>)

    val categories = listOf(
        Category("ai", "AI assistants", "AI", listOf(
            Known("com.anthropic.claude", "Claude"),
            Known("com.openai.chatgpt", "ChatGPT"),
            Known("com.google.android.apps.bard", "Gemini"),
            Known("ai.perplexity.app.android", "Perplexity"),
            Known("com.microsoft.copilot", "Copilot"),
        )),
        Category("notes", "Notes & tasks", "Notes", listOf(
            Known("com.samsung.android.app.notes", "Samsung Notes"),
            Known("com.google.android.keep", "Google Keep"),
            Known("com.google.android.apps.tasks", "Google Tasks"),
            Known("com.samsung.android.app.reminder", "Samsung Reminder"),
            Known("com.microsoft.todos", "Microsoft To Do"),
            Known("com.todoist", "Todoist"),
            Known("notion.id", "Notion"),
            Known("md.obsidian", "Obsidian"),
        )),
        Category("browser", "Browsers", "Browse", listOf(
            Known("com.android.chrome", "Chrome"),
            Known("com.sec.android.app.sbrowser", "Samsung Internet"),
            Known("org.mozilla.firefox", "Firefox"),
            Known("com.brave.browser", "Brave"),
        )),
        Category("files", "Files", "Files", listOf(
            Known("com.sec.android.app.myfiles", "My Files"),
            Known("com.google.android.apps.nbu.files", "Files by Google"),
            Known("com.google.android.apps.docs", "Google Drive"),
            Known("com.microsoft.skydrive", "OneDrive"),
        )),
        Category("dev", "Developer tools", "Dev", listOf(
            Known("com.termux", "Termux"),
            Known("com.github.android", "GitHub"),
            Known("com.server.auditor.ssh.client", "Termius"),
            Known("com.sonelli.juicessh", "JuiceSSH"),
            Known("com.foxdebug.acode", "Acode"),
        )),
        Category("study", "Study", "Study", listOf(
            Known("com.google.android.apps.classroom", "Google Classroom"),
            Known("com.duolingo", "Duolingo"),
            Known("org.khanacademy.android", "Khan Academy"),
            Known("com.ichi2.anki", "AnkiDroid"),
            Known("org.coursera.android", "Coursera"),
            Known("com.quizlet.quizletandroid", "Quizlet"),
            Known("com.google.android.apps.translate", "Google Translate"),
        )),
    )

    fun category(id: String) = categories.first { it.id == id }
}
