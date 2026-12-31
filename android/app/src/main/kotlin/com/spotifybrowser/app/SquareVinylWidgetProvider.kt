package com.spotifybrowser.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

class SquareVinylWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, appWidgetIds, WidgetConfig.STYLE_VINYL_SQUARE)
    }

    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        WidgetRenderer.updateProviderWidgets(context, appWidgetManager, intArrayOf(appWidgetId), WidgetConfig.STYLE_VINYL_SQUARE)
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        WidgetRenderer.deleteWidgetConfig(context, appWidgetIds)
    }
}
