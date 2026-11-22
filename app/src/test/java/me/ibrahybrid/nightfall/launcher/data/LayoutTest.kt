package me.ibrahybrid.nightfall.launcher.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LayoutTest {

    private fun app(n: String) = AppKey("pkg.$n", "pkg.$n.Main", 0)
    private fun appItem(n: String) = AppItem("id-$n", app(n))
    private fun base(cols: Int = 4, rows: Int = 6) =
        Layout.normalize(LauncherConfig(settings = LauncherSettings(columns = cols, rows = rows, dockSlots = 4)))

    @Test fun fitsRespectsBoundsAndOverlap() {
        val items = listOf(Placed(BuiltInItem("clock", BuiltIn.CLOCK), 0, 0, 0, 4, 2))
        assertFalse(Layout.fits(items, 0, 0, 1, 1, 1, 4, 6))
        assertTrue(Layout.fits(items, 0, 0, 2, 1, 1, 4, 6))
        assertTrue(Layout.fits(items, 1, 0, 0, 1, 1, 4, 6))
        assertFalse(Layout.fits(items, 0, 3, 5, 2, 1, 4, 6))
        assertTrue(Layout.fits(items, 0, 0, 0, 4, 2, 4, 6, ignoreId = "clock"))
    }

    @Test fun addToHomeFillsThenAddsPage() {
        var c = base(cols = 3, rows = 4)
        repeat(12) { i -> c = Layout.addToHome(c, appItem("a$i"), 1, 1, 0)!!.first }
        assertEquals(1, c.pageCount)
        val (next, page) = Layout.addToHome(c, appItem("extra"), 1, 1, 0)!!
        assertEquals(1, page)
        assertEquals(2, next.pageCount)
    }

    @Test fun normalizeRelocatesItemsWhenGridShrinks() {
        var c = base(cols = 5, rows = 6)
        c = c.copy(items = listOf(Placed(appItem("x"), 0, 4, 5), Placed(BuiltInItem("w", BuiltIn.CLOCK), 0, 0, 0, 5, 2)))
        val shrunk = Layout.normalize(c.copy(settings = c.settings.copy(columns = 4, rows = 5)))
        shrunk.items.forEach { p ->
            assertTrue("in bounds: $p", p.x + p.w <= 4 && p.y + p.h <= 5)
        }
        assertEquals(2, shrunk.items.size)
        // no overlaps
        for (a in shrunk.items) for (b in shrunk.items) if (a !== b && a.page == b.page) {
            val overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
            assertFalse("$a overlaps $b", overlap)
        }
    }

    @Test fun dockOverflowMovesToHome() {
        val c = base().copy(dock = listOf(appItem("1"), appItem("2"), appItem("3"), appItem("4")))
        val smaller = Layout.normalize(c.copy(settings = c.settings.copy(dockSlots = 3)))
        assertEquals(3, smaller.dock.size)
        assertTrue(smaller.items.any { it.item.id == "id-4" })
    }

    @Test fun dropAppOnAppMakesFolderAndOnFolderAppends() {
        var c = base().copy(items = listOf(Placed(appItem("a"), 0, 0, 3), Placed(appItem("b"), 0, 1, 3), Placed(appItem("c"), 0, 2, 3)))
        c = Layout.dropOnto(c, "id-b", "id-a")!!
        val folder = c.items.first { it.x == 0 && it.y == 3 }.item as FolderItem
        assertEquals(listOf(app("a"), app("b")), folder.apps)
        assertNull(c.items.firstOrNull { it.item.id == "id-b" })
        c = Layout.dropOnto(c, "id-c", folder.id)!!
        assertEquals(3, (Layout.find(c, folder.id) as FolderItem).apps.size)
    }

    @Test fun cannotDropOntoWidget() {
        val c = base().copy(items = listOf(Placed(appItem("a"), 0, 0, 3), Placed(BuiltInItem("w", BuiltIn.BATTERY), 0, 0, 0, 2, 1)))
        assertNull(Layout.dropOnto(c, "id-a", "w"))
    }

    @Test fun moveBetweenGridAndDock() {
        var c = base().copy(items = listOf(Placed(appItem("a"), 0, 0, 0)), dock = listOf(appItem("d"), null, null, null))
        c = Layout.moveToDock(c, "id-a", 1)!!
        assertEquals("id-a", c.dock[1]?.id)
        assertTrue(c.items.isEmpty())
        c = Layout.moveTo(c, "id-d", 0, 2, 2)!!
        assertNull(c.dock[0])
        assertEquals(2, c.items.single().x)
        // Widgets never go in the dock.
        c = c.copy(items = c.items + Placed(BuiltInItem("w", BuiltIn.DATE), 0, 0, 4, 2, 1))
        assertNull(Layout.moveToDock(c, "w", 2))
    }

    @Test fun removeAppCleansFoldersAndCollapses() {
        val f = FolderItem("f", "F", listOf(app("a"), app("b")))
        var c = base().copy(items = listOf(Placed(f, 0, 0, 0), Placed(appItem("b"), 0, 1, 0)), usage = mapOf(app("b").id to 3f))
        c = Layout.removeApp(c, "pkg.b", 0)
        assertEquals(1, c.items.size)
        val left = c.items.single().item
        assertTrue(left is AppItem && left.app == app("a"))
        assertTrue(c.usage.isEmpty())
    }

    @Test fun removePageShiftsLaterPages() {
        var c = base().copy(pageCount = 3, items = listOf(Placed(appItem("a"), 0, 0, 0), Placed(appItem("b"), 1, 0, 0), Placed(appItem("c"), 2, 0, 0)))
        val (next, removed) = Layout.removePage(c, 1)
        assertEquals(2, next.pageCount)
        assertEquals(listOf("id-b"), removed.map { it.item.id })
        assertEquals(1, next.items.first { it.item.id == "id-c" }.page)
    }

    @Test fun resizeOnlyIntoFreeCells() {
        val c = base().copy(items = listOf(Placed(BuiltInItem("w", BuiltIn.DATE), 0, 0, 0, 2, 1), Placed(appItem("a"), 0, 2, 0)))
        assertNull(Layout.resize(c, "w", 3, 1))
        assertNotNull(Layout.resize(c, "w", 2, 2))
    }

    @Test fun usageDecaysAndAccumulates() {
        var c = base()
        repeat(3) { c = Layout.recordLaunch(c, app("a")) }
        c = Layout.recordLaunch(c, app("b"))
        assertTrue(c.usage[app("a").id]!! > c.usage[app("b").id]!!)
    }

    @Test fun jsonRoundTrip() {
        val c = base().copy(
            items = listOf(Placed(FolderItem("f", "AI", listOf(app("a"))), 0, 0, 0), Placed(WidgetItem("w", 7, "x/y"), 0, 0, 1, 4, 2)),
            dock = listOf(appItem("d"), null, null, null), hidden = setOf("h"),
        )
        val text = LauncherStore.json.encodeToString(LauncherConfig.serializer(), c)
        assertEquals(c, LauncherStore.json.decodeFromString(LauncherConfig.serializer(), text))
    }

    @Test fun removeAppAlsoRemovesItsWidgets() {
        val c = Layout.normalize(LauncherConfig(items = listOf(
            Placed(WidgetItem("w1", 7, "com.weather/.Provider"), 0, 0, 0, 2, 2),
            Placed(WidgetItem("w2", 8, "com.other/.Provider"), 0, 2, 0, 2, 2),
        )))
        val after = Layout.removeApp(c, "com.weather", user = 0L, ownerSerial = 0L)
        assertEquals(listOf("w2"), after.items.map { it.item.id })
        // A removal in another profile leaves personal widgets alone.
        assertEquals(2, Layout.removeApp(c, "com.weather", user = 10L, ownerSerial = 0L).items.size)
    }

    @Test fun itemCountDetectsDroppedItems() {
        // Seven pages, each filled by one full-page widget.
        val full = Layout.normalize(LauncherConfig(
            pageCount = LauncherSettings.MAX_PAGES,
            items = (0 until LauncherSettings.MAX_PAGES).map { p -> Placed(WidgetItem("w$p", p, "a/.B"), p, 0, 0, 4, 6) },
        ))
        assertEquals(LauncherSettings.MAX_PAGES, Layout.itemCount(full))
        // A smaller grid still fits: each widget is clamped to the new size.
        val shrunk = full.copy(settings = full.settings.copy(columns = 3, rows = 4))
        assertEquals(Layout.itemCount(shrunk), Layout.itemCount(Layout.normalize(shrunk)))
        // One more item than fits: normalize would drop it, and itemCount reveals that.
        val extra = full.copy(items = full.items + Placed(appItem("x"), 0, 0, 0))
        assertTrue(Layout.itemCount(Layout.normalize(extra)) < Layout.itemCount(extra))
    }
}
