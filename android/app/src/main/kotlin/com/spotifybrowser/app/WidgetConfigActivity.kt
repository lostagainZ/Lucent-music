package com.spotifybrowser.app

import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import kotlin.math.min

class WidgetConfigActivity : AppCompatActivity() {
    private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setResult(RESULT_CANCELED)

        appWidgetId = intent?.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        val info = try { AppWidgetManager.getInstance(this).getAppWidgetInfo(appWidgetId) } catch (_: Exception) { null }
        val providerClass = info?.provider?.className ?: ""
        val defaultStyle = when {
            providerClass.endsWith("VinylWidgetProvider") -> WidgetConfig.STYLE_VINYL_WIDE
            providerClass.endsWith("MujiCdWidgetProvider") -> WidgetConfig.STYLE_MUJI_CD
            providerClass.endsWith("SquareVinylWidgetProvider") -> WidgetConfig.STYLE_VINYL_SQUARE
            providerClass.endsWith("StatsWidgetProvider") -> WidgetConfig.STYLE_STATS
            providerClass.endsWith("QuoteWidgetProvider") -> WidgetConfig.STYLE_MUSIC_QUOTE
            providerClass.endsWith("LyricsWidgetProvider") -> WidgetConfig.STYLE_LYRICS_PREVIEW
            providerClass.endsWith("RecentWidgetProvider") -> WidgetConfig.STYLE_RECENT_PLAYED
            providerClass.endsWith("PlaylistWidgetProvider") -> WidgetConfig.STYLE_PLAYLIST
            providerClass.endsWith("HistoryWidgetProvider") -> WidgetConfig.STYLE_LISTEN_HISTORY
            else -> WidgetRenderer.getDefaultConfig(this).style
        }
        val existing = WidgetRenderer.getConfigForWidget(this, appWidgetId, defaultStyle)

        val root = ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#111216"))
            isFillViewport = true
        }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(52, 72, 52, 120)
        }
        root.addView(col)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            col.setPadding(52 + bars.left, 56 + bars.top, 52 + bars.right, 64 + bars.bottom)
            insets
        }

        fun sectionTitle(txt: String): TextView = TextView(this).apply {
            text = txt
            textSize = 13f
            setTextColor(Color.parseColor("#A4A6B2"))
            setPadding(4, 28, 4, 10)
            isAllCaps = true
        }

        fun makeCard(): LinearLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(34, 24, 34, 24)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1B1D24"))
                cornerRadius = 42f
                setStroke(2, Color.parseColor("#2E313D"))
            }
        }

        fun makeInput(hint: String, value: String, multiline: Boolean = false): EditText = EditText(this).apply {
            this.hint = hint
            setText(value)
            textSize = 15f
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#8A8C98"))
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#1ED760"))
            inputType = if (multiline) {
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            } else {
                InputType.TYPE_CLASS_TEXT
            }
            if (multiline) {
                minLines = 2
                gravity = Gravity.TOP or Gravity.START
            } else {
                maxLines = 1
            }
            setPadding(8, 18, 8, 18)
        }

        fun makeRadioOption(group: RadioGroup, label: String, tagValue: String, checked: Boolean): RadioButton =
            RadioButton(this).apply {
                id = View.generateViewId()
                text = label
                textSize = 15f
                setTextColor(Color.WHITE)
                setPadding(12, 18, 12, 18)
                tag = tagValue
                group.addView(this)
                if (checked) isChecked = true
            }

        col.addView(TextView(this).apply {
            text = getString(R.string.widget_cfg_title)
            textSize = 24f
            setTextColor(Color.WHITE)
            setPadding(4, 0, 4, 8)
            paint.isFakeBoldText = true
        })
        col.addView(TextView(this).apply {
            text = getString(R.string.widget_cfg_subtitle)
            textSize = 14f
            setTextColor(Color.parseColor("#9A9CA8"))
            setPadding(4, 0, 4, 20)
        })

        // Contextual style settings (shown only for the matching widget style)
        val statsSection = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val quoteSection = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val playlistSection = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        var pickedStatsPeriod = if (existing.statsPeriod == "daily") "daily" else "weekly"
        statsSection.addView(sectionTitle(getString(R.string.widget_cfg_section_stats)))
        val statsCard = makeCard()
        val statsGroup = RadioGroup(this)
        makeRadioOption(statsGroup, getString(R.string.widget_cfg_stats_daily), "daily", pickedStatsPeriod == "daily")
        makeRadioOption(statsGroup, getString(R.string.widget_cfg_stats_weekly), "weekly", pickedStatsPeriod == "weekly")
        statsGroup.setOnCheckedChangeListener { grp, checkedId ->
            pickedStatsPeriod = (grp.findViewById<RadioButton>(checkedId)?.tag as? String) ?: pickedStatsPeriod
        }
        statsCard.addView(statsGroup)
        statsSection.addView(statsCard)

        val quoteTextEdit = makeInput(getString(R.string.widget_cfg_quote_text_hint), existing.quoteText, multiline = true)
        val quoteSongEdit = makeInput(getString(R.string.widget_cfg_quote_song_hint), existing.quoteSong)
        val quoteArtistEdit = makeInput(getString(R.string.widget_cfg_quote_artist_hint), existing.quoteArtist)
        val quoteCoverEdit = makeInput(getString(R.string.widget_cfg_quote_cover_hint), existing.quoteCover)
        quoteSection.addView(sectionTitle(getString(R.string.widget_cfg_section_quote)))
        val quoteCard = makeCard()
        quoteCard.addView(quoteTextEdit)
        quoteCard.addView(quoteSongEdit)
        quoteCard.addView(quoteArtistEdit)
        quoteCard.addView(quoteCoverEdit)
        quoteSection.addView(quoteCard)

        val playlistNameEdit = makeInput(getString(R.string.widget_cfg_playlist_hint), existing.playlistName)
        val playlistIdEdit = makeInput(getString(R.string.widget_cfg_playlist_id_hint), existing.playlistId)
        playlistSection.addView(sectionTitle(getString(R.string.widget_cfg_section_playlist)))
        val playlistCard = makeCard()
        val storedPlaylists = try {
            JSONObject(getSharedPreferences("mp_prefs", MODE_PRIVATE).getString("widget_data_json", "{}") ?: "{}")
                .optJSONArray("playlists")
        } catch (_: Exception) {
            null
        }
        if (storedPlaylists != null && storedPlaylists.length() > 0) {
            val playlistGroup = RadioGroup(this)
            val limit = min(storedPlaylists.length(), 20)
            for (i in 0 until limit) {
                val item = storedPlaylists.optJSONObject(i) ?: continue
                val name = item.optString("name", "").ifBlank { "Playlist" }
                val id = item.optString("id", "")
                val rb = makeRadioOption(playlistGroup, name, id, existing.playlistId.isNotBlank() && id == existing.playlistId)
                rb.setOnCheckedChangeListener { buttonView, isChecked ->
                    if (isChecked) {
                        playlistNameEdit.setText(name)
                        playlistIdEdit.setText(id)
                    }
                }
            }
            playlistCard.addView(playlistGroup)
        } else {
            playlistCard.addView(TextView(this).apply {
                text = getString(R.string.widget_cfg_playlist_empty)
                textSize = 13.5f
                setTextColor(Color.parseColor("#9A9CA8"))
                setPadding(4, 4, 4, 16)
            })
        }
        playlistCard.addView(playlistNameEdit)
        playlistCard.addView(playlistIdEdit)
        playlistSection.addView(playlistCard)

        // Style selection
        col.addView(sectionTitle(getString(R.string.widget_cfg_section_style)))
        val styleCard = makeCard()
        val styleGroup = RadioGroup(this)
        val styles = listOf(
            WidgetConfig.STYLE_NOW_PLAYING to getString(R.string.widget_cfg_style_now_playing),
            WidgetConfig.STYLE_LYRICS_PREVIEW to getString(R.string.widget_cfg_style_lyrics),
            WidgetConfig.STYLE_STATS to getString(R.string.widget_cfg_style_stats),
            WidgetConfig.STYLE_MUSIC_QUOTE to getString(R.string.widget_cfg_style_quote),
            WidgetConfig.STYLE_RECENT_PLAYED to getString(R.string.widget_cfg_style_recent),
            WidgetConfig.STYLE_PLAYLIST to getString(R.string.widget_cfg_style_playlist),
            WidgetConfig.STYLE_LISTEN_HISTORY to getString(R.string.widget_cfg_style_history),
            WidgetConfig.STYLE_VINYL_WIDE to getString(R.string.widget_cfg_style_vinyl_wide),
            WidgetConfig.STYLE_VINYL_SQUARE to getString(R.string.widget_cfg_style_vinyl_square)
        )
        var pickedStyle = existing.style
        var refreshStyleSections: () -> Unit = {}
        styles.forEachIndexed { idx, (key, label) ->
            makeRadioOption(
                styleGroup,
                label,
                key,
                key == existing.style || (idx == 0 && styles.none { it.first == existing.style })
            )
        }
        styleGroup.setOnCheckedChangeListener { grp, checkedId ->
            val btn = grp.findViewById<RadioButton>(checkedId)
            pickedStyle = (btn?.tag as? String) ?: pickedStyle
            refreshStyleSections()
        }
        styleCard.addView(styleGroup)
        col.addView(styleCard)

        col.addView(statsSection)
        col.addView(quoteSection)
        col.addView(playlistSection)
        refreshStyleSections = {
            statsSection.visibility = if (pickedStyle == WidgetConfig.STYLE_STATS) View.VISIBLE else View.GONE
            quoteSection.visibility = if (pickedStyle == WidgetConfig.STYLE_MUSIC_QUOTE) View.VISIBLE else View.GONE
            playlistSection.visibility = if (pickedStyle == WidgetConfig.STYLE_PLAYLIST) View.VISIBLE else View.GONE
        }
        refreshStyleSections()

        // Theme selection
        col.addView(sectionTitle(getString(R.string.widget_cfg_section_theme)))
        val themeCard = makeCard()
        val themeGroup = RadioGroup(this)
        val themes = listOf(
            WidgetConfig.THEME_FOLLOW_APP to getString(R.string.widget_cfg_theme_follow_app),
            WidgetConfig.THEME_LIQUID_FROSTED to getString(R.string.widget_cfg_theme_frosted),
            WidgetConfig.THEME_LIQUID_REGULAR to getString(R.string.widget_cfg_theme_regular),
            WidgetConfig.THEME_LIQUID_DARK to getString(R.string.widget_cfg_theme_dark),
            WidgetConfig.THEME_FROSTED_LIGHT to getString(R.string.widget_cfg_theme_light),
            WidgetConfig.THEME_DYNAMIC_ART to getString(R.string.widget_cfg_theme_dynamic)
        )
        var pickedTheme = existing.theme
        themes.forEachIndexed { idx, (key, label) ->
            makeRadioOption(
                themeGroup,
                label,
                key,
                key == existing.theme || (idx == 0 && themes.none { it.first == existing.theme })
            )
        }
        themeGroup.setOnCheckedChangeListener { grp, checkedId ->
            val btn = grp.findViewById<RadioButton>(checkedId)
            pickedTheme = (btn?.tag as? String) ?: pickedTheme
        }
        themeCard.addView(themeGroup)
        col.addView(themeCard)

        // Opacity slider
        col.addView(sectionTitle(getString(R.string.widget_cfg_section_opacity)))
        val opCard = makeCard()
        var pickedOpacity = existing.opacity.coerceIn(55, 100)
        val opLabel = TextView(this).apply {
            text = getString(R.string.widget_cfg_opacity_value, pickedOpacity)
            textSize = 14.5f
            setTextColor(Color.WHITE)
            setPadding(4, 0, 4, 14)
        }
        val opSeek = SeekBar(this).apply {
            max = 45
            progress = (pickedOpacity - 55).coerceIn(0, 45)
            progressTintList = ColorStateList.valueOf(Color.parseColor("#1ED760"))
            thumbTintList = ColorStateList.valueOf(Color.WHITE)
            progressBackgroundTintList = ColorStateList.valueOf(Color.parseColor("#383C4A"))
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    pickedOpacity = 55 + p
                    opLabel.text = getString(R.string.widget_cfg_opacity_value, pickedOpacity)
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        opCard.addView(opLabel)
        opCard.addView(opSeek)
        col.addView(opCard)

        // Options toggles
        col.addView(sectionTitle(getString(R.string.widget_cfg_section_features)))
        val optCard = makeCard()
        val cbLike = CheckBox(this).apply {
            text = getString(R.string.widget_cfg_show_like)
            textSize = 15f
            setTextColor(Color.WHITE)
            isChecked = existing.showLike
            setPadding(8, 14, 8, 14)
        }
        val cbLyrics = CheckBox(this).apply {
            text = getString(R.string.widget_cfg_show_lyrics)
            textSize = 15f
            setTextColor(Color.WHITE)
            isChecked = existing.showLyrics
            setPadding(8, 14, 8, 14)
        }
        val cbVinylArt = CheckBox(this).apply {
            text = getString(R.string.widget_cfg_vinyl_art)
            textSize = 15f
            setTextColor(Color.WHITE)
            isChecked = existing.vinylArtCenter
            setPadding(8, 14, 8, 14)
        }
        optCard.addView(cbLike)
        optCard.addView(cbLyrics)
        optCard.addView(cbVinylArt)
        col.addView(optCard)

        // Save button
        val applyBtn = Button(this).apply {
            text = getString(R.string.widget_cfg_apply)
            textSize = 16f
            setTextColor(Color.BLACK)
            isAllCaps = false
            paint.isFakeBoldText = true
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#FFFFFF"))
                cornerRadius = 999f
            }
            setPadding(0, 32, 0, 32)
        }
        val btnParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = 48
        }
        applyBtn.setOnClickListener {
            val finalCfg = existing.copy(
                style = pickedStyle,
                theme = pickedTheme,
                opacity = pickedOpacity,
                showLike = cbLike.isChecked,
                showLyrics = cbLyrics.isChecked,
                vinylArtCenter = cbVinylArt.isChecked,
                statsPeriod = pickedStatsPeriod,
                quoteText = quoteTextEdit.text.toString().trim(),
                quoteSong = quoteSongEdit.text.toString().trim(),
                quoteArtist = quoteArtistEdit.text.toString().trim(),
                quoteCover = quoteCoverEdit.text.toString().trim(),
                playlistId = playlistIdEdit.text.toString().trim(),
                playlistName = playlistNameEdit.text.toString().trim()
            )
            WidgetRenderer.saveConfigForWidget(this, appWidgetId, finalCfg)
            WidgetRenderer.refreshAll(this)
            val resultValue = Intent().apply {
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            setResult(RESULT_OK, resultValue)
            finish()
        }
        col.addView(applyBtn, btnParams)

        setContentView(root)
    }
}
