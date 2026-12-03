package it.gianlucamorello.mar

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import uniffi.mar_core.*

class MarCoreNativeModule : Module() {
  private var engine: MarCoreEngine? = null

  private fun ensureEngine(): MarCoreEngine {
    return engine ?: MarCoreEngine().also { engine = it }
  }

  private val listener = object : MarEventListener {
    override fun onSnapshot(snapshotJson: String) {
      sendEvent("onStateSnapshot", mapOf("snapshotJson" to snapshotJson))
    }

    override fun onLinkState(state: LiveLinkState) {
      val label = when (state) {
        LiveLinkState.LIVE -> "live"
        LiveLinkState.CONNECTING -> "connecting"
        LiveLinkState.RECONNECTING -> "reconnecting"
        LiveLinkState.OFFLINE -> "offline"
      }
      sendEvent("onLinkState", mapOf("state" to label))
    }

    override fun onVideoFrame(side: String, jpegBase64: String) {
      sendEvent("onVideoFrame", mapOf("side" to side, "jpegBase64" to jpegBase64))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("MarCoreNative")

    Events("onStateSnapshot", "onLinkState", "onVideoFrame")

    AsyncFunction("configureApi") { baseUrl: String ->
      ensureEngine().configureApi(baseUrl)
    }

    AsyncFunction("login") { username: String, password: String ->
      val session = ensureEngine().login(username, password)
      mapOf(
        "token" to session.token,
        "user" to mapOf(
          "id" to session.user.id,
          "username" to session.user.username,
          "isAdmin" to session.user.isAdmin
        )
      )
    }

    AsyncFunction("getControlLock") { token: String ->
      val s = ensureEngine().getControlLock(token)
      mapOf(
        "isHeld" to s.isHeld,
        "holderUserId" to s.holderUserId,
        "holderUsername" to s.holderUsername,
        "expiresInSeconds" to s.expiresInSeconds,
        "isHeldByCaller" to s.isHeldByCaller
      )
    }

    AsyncFunction("acquireControlLock") { token: String, force: Boolean ->
      val s = ensureEngine().acquireControlLock(token, force)
      mapOf(
        "isHeld" to s.isHeld,
        "holderUserId" to s.holderUserId,
        "holderUsername" to s.holderUsername,
        "expiresInSeconds" to s.expiresInSeconds,
        "isHeldByCaller" to s.isHeldByCaller
      )
    }

    AsyncFunction("releaseControlLock") { token: String, force: Boolean ->
      ensureEngine().releaseControlLock(token, force)
    }

    AsyncFunction("connectGateway") { wsUrl: String ->
      ensureEngine().connectGateway(wsUrl, listener)
    }

    AsyncFunction("disconnectGateway") {
      ensureEngine().disconnectGateway()
    }

    AsyncFunction("sendMotion") { token: String?, command: String, speed: Int? ->
      ensureEngine().sendMotion(token, command, speed?.coerceAtLeast(0)?.toUInt())
    }

    AsyncFunction("sendEstop") {
      ensureEngine().sendEstop()
    }

    AsyncFunction("setTransportMode") { mode: String ->
      ensureEngine().setTransportMode(mode)
    }

    AsyncFunction("startVideoStream") { side: String, streamUrl: String ->
      ensureEngine().startVideoStream(side, streamUrl, listener)
    }

    AsyncFunction("stopVideoStream") { side: String ->
      ensureEngine().stopVideoStream(side)
    }

    AsyncFunction("getSnapshotJson") {
      ensureEngine().getSnapshotJson()
    }
  }
}
