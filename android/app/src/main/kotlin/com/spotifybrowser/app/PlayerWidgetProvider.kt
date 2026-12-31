package com.spotifybrowser.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

class PlayerWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, appWidgetIds, WidgetConfig.STYLE_GLASS_STRIP, isConfigurableRoot = true)
    }

    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, intArrayOf(appWidgetId), WidgetConfig.STYLE_GLASS_STRIP, isConfigurableRoot = true)
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        WidgetRenderer.deleteWidgetConfig(context, appWidgetIds)
    }

    companion object {
        var cachedArt: android.graphics.Bitmap?
            get() = WidgetRenderer.cachedArt
            set(value) { WidgetRenderer.cachedArt = value }

        fun refreshAll(context: Context) {
            WidgetRenderer.refreshAll(context)
        }
    }
}
