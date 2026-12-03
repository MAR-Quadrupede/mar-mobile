import ExpoModulesCore
import Foundation

private final class SwiftEventListener: MarEventListener {
  private weak var module: MarCoreNativeModule?

  init(module: MarCoreNativeModule) {
    self.module = module
  }

  func onSnapshot(snapshotJson: String) {
    module?.sendEvent("onStateSnapshot", ["snapshotJson": snapshotJson])
  }

  func onLinkState(state: LiveLinkState) {
    let label: String
    switch state {
    case .live: label = "live"
    case .connecting: label = "connecting"
    case .reconnecting: label = "reconnecting"
    case .offline: label = "offline"
    }
    module?.sendEvent("onLinkState", ["state": label])
  }

  func onVideoFrame(side: String, jpegBase64: String) {
    module?.sendEvent("onVideoFrame", ["side": side, "jpegBase64": jpegBase64])
  }
}

public class MarCoreNativeModule: Module {
  private var engine: MarCoreEngine?
  private lazy var listener = SwiftEventListener(module: self)

  private func ensureEngine() throws -> MarCoreEngine {
    if let existing = engine { return existing }
    let created = try MarCoreEngine()
    engine = created
    return created
  }

  public func definition() -> ModuleDefinition {
    Name("MarCoreNative")

    Events("onStateSnapshot", "onLinkState", "onVideoFrame")

    AsyncFunction("configureApi") { (baseUrl: String) in
      try self.ensureEngine().configureApi(baseUrl: baseUrl)
    }

    AsyncFunction("login") { (username: String, password: String) -> [String: Any] in
      let session = try self.ensureEngine().login(username: username, password: password)
      return [
        "token": session.token,
        "user": [
          "id": session.user.id,
          "username": session.user.username,
          "isAdmin": session.user.isAdmin
        ]
      ]
    }

    AsyncFunction("getControlLock") { (token: String) -> [String: Any?] in
      let s = try self.ensureEngine().getControlLock(token: token)
      return [
        "isHeld": s.isHeld,
        "holderUserId": s.holderUserId,
        "holderUsername": s.holderUsername,
        "expiresInSeconds": s.expiresInSeconds,
        "isHeldByCaller": s.isHeldByCaller
      ]
    }

    AsyncFunction("acquireControlLock") { (token: String, force: Bool) -> [String: Any?] in
      let s = try self.ensureEngine().acquireControlLock(token: token, force: force)
      return [
        "isHeld": s.isHeld,
        "holderUserId": s.holderUserId,
        "holderUsername": s.holderUsername,
        "expiresInSeconds": s.expiresInSeconds,
        "isHeldByCaller": s.isHeldByCaller
      ]
    }

    AsyncFunction("releaseControlLock") { (token: String, force: Bool) -> Bool in
      return try self.ensureEngine().releaseControlLock(token: token, force: force)
    }

    AsyncFunction("connectGateway") { (wsUrl: String) in
      try self.ensureEngine().connectGateway(wsUrl: wsUrl, listener: self.listener)
    }

    AsyncFunction("disconnectGateway") {
      try self.ensureEngine().disconnectGateway()
    }

    AsyncFunction("sendMotion") { (token: String?, command: String, speed: Int?) -> Bool in
      let spd = speed.map { UInt32(max(0, $0)) }
      return try self.ensureEngine().sendMotion(token: token, command: command, speed: spd)
    }

    AsyncFunction("sendEstop") { () -> Bool in
      return try self.ensureEngine().sendEstop()
    }

    AsyncFunction("setTransportMode") { (mode: String) -> Bool in
      return try self.ensureEngine().setTransportMode(mode: mode)
    }

    AsyncFunction("startVideoStream") { (side: String, streamUrl: String) in
      try self.ensureEngine().startVideoStream(side: side, streamUrl: streamUrl, listener: self.listener)
    }

    AsyncFunction("stopVideoStream") { (side: String) in
      try self.ensureEngine().stopVideoStream(side: side)
    }

    AsyncFunction("getSnapshotJson") { () -> String in
      return try self.ensureEngine().getSnapshotJson()
    }
  }
}
