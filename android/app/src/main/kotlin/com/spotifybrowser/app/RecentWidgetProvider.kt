package com.spotifybrowser.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

class RecentWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, appWidgetIds, WidgetConfig.STYLE_RECENT_PLAYED)
    }
    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, intArrayOf(appWidgetId), WidgetConfig.STYLE_RECENT_PLAYED)
    }
    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        WidgetRenderer.deleteWidgetConfig(context, appWidgetIds)
    }
}
