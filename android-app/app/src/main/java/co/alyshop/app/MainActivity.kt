package co.alyshop.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.button.MaterialButton
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var splashOverlay: LinearLayout
    private lateinit var offlineView: LinearLayout

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var hasLoadedOnce = false
    private var mainFrameError = false
    private var askedThisSession = false

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback ?: return@registerForActivityResult
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        callback.onReceiveValue(uris)
        filePathCallback = null
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val prefs = getSharedPreferences("alyshop_prefs", MODE_PRIVATE)
        if (granted) {
            prefs.edit().putBoolean("perm_permanently_denied", false).apply()
            registerPushTokenIfAvailable()
            Toast.makeText(this, "¡Notificaciones activadas! 🎉", Toast.LENGTH_SHORT).show()
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val canShowRationale = ActivityCompat.shouldShowRequestPermissionRationale(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            )
            if (!canShowRationale) {
                prefs.edit().putBoolean("perm_permanently_denied", true).apply()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val rootContainer: View = findViewById(R.id.rootContainer)
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            view.setPadding(
                bars.left,
                bars.top,
                bars.right,
                maxOf(bars.bottom, ime.bottom)
            )
            WindowInsetsCompat.CONSUMED
        }

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        progressBar = findViewById(R.id.progressBar)
        splashOverlay = findViewById(R.id.splashOverlay)
        offlineView = findViewById(R.id.offlineView)

        val retryButton: MaterialButton = findViewById(R.id.retryButton)
        retryButton.setOnClickListener {
            mainFrameError = false
            offlineView.visibility = View.GONE
            splashOverlay.visibility = View.VISIBLE
            webView.reload()
        }

        AlyshopMessagingService.ensureNotificationChannel(this)
        setupSwipeRefresh()
        setupWebView()
        setupBackNavigation()

        val initialAuthUrl = resolveAuthDeepLinkUrl(intent)
        val initialNotifUrl = resolveNotificationTargetUrl(intent)
        if (initialAuthUrl != null) {
            webView.loadUrl(initialAuthUrl)
        } else if (initialNotifUrl != null) {
            webView.loadUrl(initialNotifUrl)
        } else if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            hasLoadedOnce = true
            splashOverlay.visibility = View.GONE
            askedThisSession = savedInstanceState.getBoolean("asked_this_session", false)
        } else {
            webView.loadUrl(getString(R.string.store_url))
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (hasNotificationPermissionGranted()) {
            registerPushTokenIfAvailable()
        }
    }

    override fun onPause() {
        webView.onPause()
        try {
            CookieManager.getInstance().flush()
        } catch (_: Exception) {
        }
        super.onPause()
    }

    override fun onStop() {
        try {
            CookieManager.getInstance().flush()
        } catch (_: Exception) {
        }
        super.onStop()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val callbackUrl = resolveAuthDeepLinkUrl(intent)
        if (callbackUrl != null) {
            mainFrameError = false
            offlineView.visibility = View.GONE
            webView.loadUrl(callbackUrl)
            return
        }

        val notifUrl = resolveNotificationTargetUrl(intent)
        if (notifUrl != null) {
            mainFrameError = false
            offlineView.visibility = View.GONE
            webView.loadUrl(notifUrl)
        }
    }

    private fun hasNotificationPermissionGranted(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val permGranted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!permGranted) return false
        }
        return NotificationManagerCompat.from(this).areNotificationsEnabled()
    }

    private fun suggestAndRequestNotificationPermission() {
        if (hasNotificationPermissionGranted()) {
            registerPushTokenIfAvailable()
            return
        }

        if (askedThisSession) return
        askedThisSession = true

        showNotificationPromptDialog()
    }

    private fun showNotificationPromptDialog() {
        if (isFinishing || isDestroyed) return
        AlertDialog.Builder(this)
            .setTitle("¡Activa tus notificaciones!")
            .setMessage("Permite las notificaciones de alyshop para recibir avisos cuando haya promociones, descuentos y nuevos productos.")
            .setCancelable(false)
            .setPositiveButton("Permitir avisos") { _, _ ->
                triggerSystemNotificationPermissionOrSettings()
            }
            .setNegativeButton("Más tarde", null)
            .show()
    }

    private fun triggerSystemNotificationPermissionOrSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val alreadyGranted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED

            val prefs = getSharedPreferences("alyshop_prefs", MODE_PRIVATE)
            val permanentlyDenied = prefs.getBoolean("perm_permanently_denied", false)

            if (!alreadyGranted && !permanentlyDenied) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            }
        }

        // Si ya fue denegado antes en Android o desactivado en ajustes, abrir Ajustes de notificaciones de la app
        openAppNotificationSettings()
    }

    private fun openAppNotificationSettings() {
        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                }
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.fromParts("package", packageName, null)
                }
            }
            startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun registerPushTokenIfAvailable() {
        try {
            if (FirebaseApp.getApps(this).isEmpty()) return
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                AlyshopMessagingService.syncTokenToServer(applicationContext, token)
            }
        } catch (_: Exception) {
        }
    }

    private fun resolveNotificationTargetUrl(intent: Intent?): String? {
        val raw = intent?.getStringExtra(AlyshopMessagingService.EXTRA_TARGET_URL)
            ?: intent?.getStringExtra("url")
            ?: return null
        val path = if (raw.startsWith("/")) raw else "/$raw"
        return "https://${getString(R.string.store_host)}$path"
    }

    private fun resolveAuthDeepLinkUrl(intent: Intent?): String? {
        val data = intent?.data ?: return null
        if (data.scheme != "alyshop" || data.host != "auth") return null

        val baseUrl = "https://${getString(R.string.store_host)}"
        val error = data.getQueryParameter("error")
        if (!error.isNullOrBlank()) {
            return "$baseUrl/mi-cuenta?auth_error=1"
        }

        val code = data.getQueryParameter("code") ?: return null
        val next = data.getQueryParameter("next") ?: "/checkout"
        return "$baseUrl/auth/callback?code=${Uri.encode(code)}&next=${Uri.encode(next)}"
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.setColorSchemeColors(
            ContextCompat.getColor(this, R.color.alyshop_pink),
            ContextCompat.getColor(this, R.color.alyshop_purple)
        )
        swipeRefresh.setOnChildScrollUpCallback { _, _ -> webView.scrollY > 0 }
        swipeRefresh.setOnRefreshListener {
            mainFrameError = false
            webView.reload()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.setSupportMultipleWindows(false)
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.loadWithOverviewMode = false
        settings.useWideViewPort = false
        settings.textZoom = 100
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.userAgentString = "${settings.userAgentString} AlyshopAndroid"

        webView.isHorizontalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.addJavascriptInterface(AlyshopNativeBridge(), "AlyshopNative")

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                mainFrameError = false
                if (hasLoadedOnce) {
                    progressBar.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                swipeRefresh.isRefreshing = false
                progressBar.visibility = View.GONE
                CookieManager.getInstance().flush()
                view?.evaluateJavascript(
                    "document.documentElement.style.overflowX='clip';document.documentElement.style.maxWidth='100%';document.body.style.overflowX='clip';document.body.style.maxWidth='100%';",
                    null
                )
                if (url != null && (url.contains("/checkout") || url.contains("/mi-cuenta"))) {
                    if (hasNotificationPermissionGranted()) {
                        registerPushTokenIfAvailable()
                    }
                }
                if (!mainFrameError) {
                    offlineView.visibility = View.GONE
                    hasLoadedOnce = true
                    splashOverlay.animate()
                        .alpha(0f)
                        .setDuration(250)
                        .withEndAction {
                            splashOverlay.visibility = View.GONE
                            suggestAndRequestNotificationPermission()
                        }
                        .start()
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    mainFrameError = true
                    swipeRefresh.isRefreshing = false
                    progressBar.visibility = View.GONE
                    splashOverlay.visibility = View.GONE
                    offlineView.visibility = View.VISIBLE
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase().orEmpty()
                val host = uri.host?.lowercase().orEmpty()
                val path = uri.path?.lowercase().orEmpty()

                if (scheme == "alyshop") {
                    val callbackUrl = resolveAuthDeepLinkUrl(Intent(Intent.ACTION_VIEW, uri))
                    if (callbackUrl != null) {
                        webView.loadUrl(callbackUrl)
                    }
                    return true
                }

                if (scheme in setOf("whatsapp", "tel", "mailto", "sms", "geo", "intent")) {
                    openExternalUri(uri)
                    return true
                }

                if (host == "wa.me" || host == "api.whatsapp.com" || host == "chat.whatsapp.com") {
                    openExternalUri(uri)
                    return true
                }

                if (host == "accounts.google.com" || (host.endsWith(".supabase.co") && path.contains("/auth/v1/authorize"))) {
                    openInCustomTab(uri)
                    return true
                }

                if (scheme == "http" || scheme == "https") {
                    val storeHost = getString(R.string.store_host).lowercase()
                    val bareHost = storeHost.removePrefix("www.")
                    if (host == storeHost || host == bareHost || host == "www.$bareHost" || host.endsWith(".supabase.co")) {
                        return false
                    }
                    openExternalUri(uri)
                    return true
                }

                openExternalUri(uri)
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                if (newProgress >= 100) {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback

                val intent = fileChooserParams?.createIntent() ?: return false
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: ActivityNotFoundException) {
                    this@MainActivity.filePathCallback = null
                    Toast.makeText(
                        this@MainActivity,
                        "No se encontró selector de archivos",
                        Toast.LENGTH_SHORT
                    ).show()
                    false
                }
            }
        }
    }

    private fun openInCustomTab(uri: Uri) {
        try {
            val colors = CustomTabColorSchemeParams.Builder()
                .setToolbarColor(ContextCompat.getColor(this, R.color.alyshop_pink))
                .build()
            val customTabsIntent = CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(colors)
                .setShowTitle(true)
                .build()
            customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY)
            customTabsIntent.launchUrl(this, uri)
        } catch (_: Exception) {
            openExternalUri(uri)
        }
    }

    private fun openExternalUri(uri: Uri) {
        try {
            val intent = if (uri.scheme == "intent") {
                Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
            } else {
                Intent(Intent.ACTION_VIEW, uri)
            }
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(
                this,
                "No hay una aplicación instalada para abrir este enlace",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean("asked_this_session", askedThisSession)
        webView.saveState(outState)
    }

    inner class AlyshopNativeBridge {
        @JavascriptInterface
        fun openGoogleAuth(url: String) {
            runOnUiThread {
                openInCustomTab(Uri.parse(url))
            }
        }

        @JavascriptInterface
        fun areNotificationsEnabled(): Boolean {
            return hasNotificationPermissionGranted()
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread {
                if (hasNotificationPermissionGranted()) {
                    registerPushTokenIfAvailable()
                    Toast.makeText(
                        this@MainActivity,
                        "¡Las notificaciones ya están activadas! 🔔",
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    triggerSystemNotificationPermissionOrSettings()
                }
            }
        }
    }
}
