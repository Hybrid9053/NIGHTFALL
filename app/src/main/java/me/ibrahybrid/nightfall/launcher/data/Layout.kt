package me.ibrahybrid.nightfall.launcher.data

import java.util.UUID

/**
 * Pure layout logic (no Android types) so it is unit-tested on the JVM.
 * Every function returns a new [LauncherConfig]; nothing is mutated.
 */
object Layout {

    fun newId(): String = UUID.randomUUID().toString()

    // ---------- occupancy ----------

    fun fits(
        items: List<Placed>, page: Int, x: Int, y: Int, w: Int, h: Int,
        cols: Int, rows: Int, ignoreId: String? = null,
    ): Boolean {
        if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > cols || y + h > rows) return false
        return items.none { p ->
            p.page == page && p.item.id != ignoreId &&
                x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h
        }
    }

    /** First free spot on [page], scanning row by row. */
    fun findFree(items: List<Placed>, page: Int, w: Int, h: Int, cols: Int, rows: Int, ignoreId: String? = null): Pair<Int, Int>? {
        for (y in 0..rows - h) for (x in 0..cols - w) {
            if (fits(items, page, x, y, w, h, cols, rows, ignoreId)) return x to y
        }
        return null
    }

    /** Item at a cell, if any. */
    fun itemAt(items: List<Placed>, page: Int, x: Int, y: Int): Placed? =
        items.firstOrNull { it.page == page && x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h }

    // ---------- normalisation (after grid/dock/page changes or loading) ----------

    /** Everything on the home screen and in the dock, counting each folder as one item. */
    fun itemCount(c: LauncherConfig): Int = c.items.size + c.dock.count { it != null }

    fun normalize(c: LauncherConfig): LauncherConfig {
        val s = c.settings.copy(
            columns = c.settings.columns.coerceIn(LauncherSettings.COLUMNS),
            rows = c.settings.rows.coerceIn(LauncherSettings.ROWS),
            dockSlots = c.settings.dockSlots.coerceIn(LauncherSettings.DOCK_SLOTS),
            drawerColumns = c.settings.drawerColumns.coerceIn(LauncherSettings.DRAWER_COLUMNS),
            dimAmount = c.settings.dimAmount.coerceIn(0f, 0.9f),
            iconScale = c.settings.iconScale.coerceIn(0.7f, 1.3f),
            drawerOpacity = c.settings.drawerOpacity.coerceIn(0.5f, 1f),
        )
        val cols = s.columns
        val rows = s.rows
        var pages = c.pageCount.coerceIn(1, LauncherSettings.MAX_PAGES)

        // Dock: fixed length; overflow goes to the home screen.
        val overflow = c.dock.drop(s.dockSlots).filterNotNull()
        val dock = c.dock.take(s.dockSlots).let { it + List(s.dockSlots - it.size) { null } }

        val accepted = ArrayList<Placed>()
        val homeless = ArrayList<Placed>()
        for (p in c.items.sortedWith(compareBy({ it.page }, { it.y }, { it.x }))) {
            val q = p.copy(w = p.w.coerceIn(1, cols), h = p.h.coerceIn(1, rows))
            if (q.page in 0 until pages && fits(accepted, q.page, q.x, q.y, q.w, q.h, cols, rows)) accepted += q
            else homeless += q
        }
        homeless += overflow.map { Placed(it, 0, 0, 0) }
        for (p in homeless) {
            var placed = false
            val start = p.page.coerceIn(0, pages - 1)
            val order = (start until pages) + (0 until start)
            for (pg in order) {
                val spot = findFree(accepted, pg, p.w, p.h, cols, rows) ?: continue
                accepted += p.copy(page = pg, x = spot.first, y = spot.second); placed = true; break
            }
            if (!placed && pages < LauncherSettings.MAX_PAGES) {
                pages++
                accepted += p.copy(page = pages - 1, x = 0, y = 0); placed = true
            }
            // Only when all 7 pages are full: the item is dropped (its app stays in the drawer).
        }
        return c.copy(
            settings = s.copy(defaultPage = s.defaultPage.coerceIn(0, pages - 1)),
            pageCount = pages, items = accepted, dock = dock,
        )
    }

    // ---------- adding / removing ----------

    /** Adds to [preferredPage], else the next page with room, else a new page. Returns null if everything is full. */
    fun addToHome(c: LauncherConfig, item: HomeItem, w: Int, h: Int, preferredPage: Int): Pair<LauncherConfig, Int>? {
        val cols = c.settings.columns
        val rows = c.settings.rows
        val ww = w.coerceIn(1, cols)
        val hh = h.coerceIn(1, rows)
        val start = preferredPage.coerceIn(0, c.pageCount - 1)
        for (pg in (start until c.pageCount) + (0 until start)) {
            val spot = findFree(c.items, pg, ww, hh, cols, rows) ?: continue
            return c.copy(items = c.items + Placed(item, pg, spot.first, spot.second, ww, hh)) to pg
        }
        if (c.pageCount >= LauncherSettings.MAX_PAGES) return null
        val pg = c.pageCount
        return c.copy(pageCount = pg + 1, items = c.items + Placed(item, pg, 0, 0, ww, hh)) to pg
    }

    fun isOnHome(c: LauncherConfig, key: AppKey): Boolean =
        c.items.any { (it.item as? AppItem)?.app == key } || c.dock.any { (it as? AppItem)?.app == key }

    fun find(c: LauncherConfig, id: String): HomeItem? =
        c.items.firstOrNull { it.item.id == id }?.item ?: c.dock.firstOrNull { it?.id == id }

    fun remove(c: LauncherConfig, id: String): LauncherConfig = c.copy(
        items = c.items.filterNot { it.item.id == id },
        dock = c.dock.map { if (it?.id == id) null else it },
    )

    /**
     * Removes every reference to an uninstalled app (home, dock, folders). Widgets don't record
     * their profile, so they are matched by package only when the app was removed from [ownerSerial]
     * (the personal profile); a widget from a removed work app is cleaned up by Android itself.
     */
    fun removeApp(c: LauncherConfig, pkg: String, user: Long, ownerSerial: Long = user): LauncherConfig {
        fun gone(k: AppKey) = k.pkg == pkg && k.user == user
        fun fix(item: HomeItem?): HomeItem? = when (item) {
            is AppItem -> if (gone(item.app)) null else item
            is FolderItem -> collapseFolder(item.copy(apps = item.apps.filterNot(::gone)))
            is WidgetItem -> if (user == ownerSerial && item.provider.substringBefore('/') == pkg) null else item
            else -> item
        }
        return c.copy(
            items = c.items.mapNotNull { p -> fix(p.item)?.let { p.copy(item = it) } },
            dock = c.dock.map(::fix),
            hidden = c.hidden.filterNot { it.startsWith("$pkg/") && it.endsWith("#$user") }.toSet(),
            usage = c.usage.filterKeys { !(it.startsWith("$pkg/") && it.endsWith("#$user")) },
        )
    }

    /** A folder with one app becomes that app; an empty folder disappears. */
    fun collapseFolder(f: FolderItem): HomeItem? = when (f.apps.size) {
        0 -> null
        1 -> AppItem(f.id, f.apps.first())
        else -> f
    }

    // ---------- moving ----------

    fun moveTo(c: LauncherConfig, id: String, page: Int, x: Int, y: Int): LauncherConfig? {
        val cols = c.settings.columns
        val rows = c.settings.rows
        val onGrid = c.items.firstOrNull { it.item.id == id }
        if (onGrid != null) {
            if (!fits(c.items, page, x, y, onGrid.w, onGrid.h, cols, rows, ignoreId = id)) return null
            return c.copy(items = c.items.map { if (it.item.id == id) it.copy(page = page, x = x, y = y) else it })
        }
        val slot = c.dock.indexOfFirst { it?.id == id }
        if (slot < 0) return null
        if (!fits(c.items, page, x, y, 1, 1, cols, rows)) return null
        return c.copy(
            items = c.items + Placed(c.dock[slot]!!, page, x, y),
            dock = c.dock.toMutableList().also { it[slot] = null },
        )
    }

    /** Moves an app/folder into a dock slot. An occupied slot swaps places with the moving item. */
    fun moveToDock(c: LauncherConfig, id: String, slot: Int): LauncherConfig? {
        if (slot !in c.dock.indices) return null
        val target = c.dock[slot]
        if (target?.id == id) return c
        val dock = c.dock.toMutableList()
        val fromSlot = dock.indexOfFirst { it?.id == id }
        if (fromSlot >= 0) {
            dock[fromSlot] = target
            dock[slot] = c.dock[fromSlot]
            return c.copy(dock = dock)
        }
        val onGrid = c.items.firstOrNull { it.item.id == id } ?: return null
        if (onGrid.isWidget) return null
        dock[slot] = onGrid.item
        val items = c.items.filterNot { it.item.id == id }.let { list ->
            if (target == null) list else list + onGrid.copy(item = target)
        }
        return c.copy(items = items, dock = dock)
    }

    /**
     * Drops an app onto another item: app + app → new folder, app + folder → added to folder.
     * Returns null if the drop makes no sense (e.g. onto a widget, or a folder onto a folder).
     */
    fun dropOnto(c: LauncherConfig, movingId: String, targetId: String): LauncherConfig? {
        if (movingId == targetId) return null
        val moving = find(c, movingId) as? AppItem ?: return null
        val target = find(c, targetId) ?: return null
        val merged: HomeItem = when (target) {
            is AppItem -> if (target.app == moving.app) return null
                else FolderItem(newId(), "Folder", listOf(target.app, moving.app))
            is FolderItem -> if (moving.app in target.apps) target else target.copy(apps = target.apps + moving.app)
            else -> return null
        }
        val without = remove(c, movingId)
        return without.copy(
            items = without.items.map { if (it.item.id == targetId) it.copy(item = merged) else it },
            dock = without.dock.map { if (it?.id == targetId) merged else it },
        )
    }

    fun replaceItem(c: LauncherConfig, id: String, newItem: HomeItem?): LauncherConfig = c.copy(
        items = c.items.mapNotNull { if (it.item.id == id) newItem?.let { n -> it.copy(item = n) } else it },
        dock = c.dock.map { if (it?.id == id) newItem else it },
    )

    fun resize(c: LauncherConfig, id: String, w: Int, h: Int): LauncherConfig? {
        val p = c.items.firstOrNull { it.item.id == id } ?: return null
        if (!fits(c.items, p.page, p.x, p.y, w, h, c.settings.columns, c.settings.rows, ignoreId = id)) return null
        return c.copy(items = c.items.map { if (it.item.id == id) it.copy(w = w, h = h) else it })
    }

    // ---------- pages ----------

    fun addPage(c: LauncherConfig): LauncherConfig =
        if (c.pageCount >= LauncherSettings.MAX_PAGES) c else c.copy(pageCount = c.pageCount + 1)

    /** Removes a page and everything on it; later pages shift left. Returns the removed items (to clean up widgets). */
    fun removePage(c: LauncherConfig, page: Int): Pair<LauncherConfig, List<Placed>> {
        if (c.pageCount <= 1) return c to emptyList()
        val removed = c.items.filter { it.page == page }
        val items = c.items.filter { it.page != page }.map { if (it.page > page) it.copy(page = it.page - 1) else it }
        val def = c.settings.defaultPage.let { if (it > page) it - 1 else it }.coerceIn(0, c.pageCount - 2)
        return c.copy(pageCount = c.pageCount - 1, items = items, settings = c.settings.copy(defaultPage = def)) to removed
    }

    // ---------- usage ----------

    fun recordLaunch(c: LauncherConfig, key: AppKey): LauncherConfig {
        val decayed = c.usage.mapValues { it.value * 0.97f }.filterValues { it > 0.05f }
        return c.copy(usage = decayed + (key.id to ((decayed[key.id] ?: 0f) + 1f)))
    }
}
