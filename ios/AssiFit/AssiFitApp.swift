import SwiftUI
import FirebaseCore
import FirebaseAuth
import FirebaseFirestore
import FirebaseStorage
import FirebaseAppCheck

final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(_ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
#if DEBUG
    AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
#else
    AppCheck.setAppCheckProviderFactory(AppAttestProviderFactory())
#endif
    FirebaseApp.configure()
    return true
  }
}

@MainActor
final class SessionModel: ObservableObject {
  @Published var user: User?
  @Published var email = ""
  @Published var message = ""
  @Published var isVIP = false
  @Published var shopId: String?
  private var listener: AuthStateDidChangeListenerHandle?

  init() {
    listener = Auth.auth().addStateDidChangeListener { [weak self] _, user in
      Task { @MainActor in
        self?.user = user
        if let user { await self?.loadMembership(uid: user.uid) }
      }
    }
  }

  deinit { if let listener { Auth.auth().removeStateDidChangeListener(listener) } }

  func sendLink() {
    let settings = ActionCodeSettings()
    settings.handleCodeInApp = true
    settings.url = URL(string: "https://makeupsuri-auth-test-16e83.firebaseapp.com/login")
    settings.setIOSBundleID("com.assifit.app")
    Auth.auth().sendSignInLink(toEmail: email, actionCodeSettings: settings) { [weak self] error in
      DispatchQueue.main.async {
        if let error { self?.message = "로그인 링크 전송 실패: \(error.localizedDescription)" }
        else {
          UserDefaults.standard.set(self?.email, forKey: "assifit.login.email")
          self?.message = "이메일로 보낸 로그인 링크를 눌러 주세요."
        }
      }
    }
  }

  func completeEmailLink(_ link: String) {
    guard Auth.auth().isSignIn(withEmailLink: link),
          let savedEmail = UserDefaults.standard.string(forKey: "assifit.login.email") else { return }
    Auth.auth().signIn(withEmail: savedEmail, link: link) { [weak self] _, error in
      DispatchQueue.main.async {
        self?.message = error == nil ? "로그인했어요." : "로그인 실패: \(error!.localizedDescription)"
      }
    }
  }

  func signOut() {
    try? Auth.auth().signOut()
    user = nil
    isVIP = false
    shopId = nil
  }

  private func loadMembership(uid: String) async {
    do {
      let snapshot = try await Firestore.firestore().collection("users").document(uid).getDocument()
      shopId = snapshot.data()?["activeShopId"] as? String
      let plan = snapshot.data()?["plan"] as? String ?? "perpetual"
      let expiry = (snapshot.data()?["vipUntil"] as? Timestamp)?.dateValue()
      isVIP = plan == "vip" && (expiry == nil || expiry! > Date())
    } catch {
      message = "회원 정보를 확인하지 못했어요."
    }
  }

  func backupConsent(fileURL: URL, consentId: String) async throws {
    guard isVIP, let uid = user?.uid, let shopId else { throw AssiFitError.vipRequired }
    let path = "shops/\(shopId)/consents/\(consentId).pdf"
    _ = try await Storage.storage().reference(withPath: path).putFileAsync(from: fileURL)
    try await Firestore.firestore().collection("shops").document(shopId)
      .collection("consents").document(consentId).setData([
        "ownerUid": uid, "storagePath": path, "updatedAt": FieldValue.serverTimestamp()
      ], merge: true)
  }
}

enum AssiFitError: LocalizedError {
  case vipRequired
  var errorDescription: String? { "VIP 회원만 동의서를 서버에 자동 백업할 수 있어요." }
}

@main
struct AssiFitApp: App {
  @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
  @StateObject private var session = SessionModel()

  var body: some Scene {
    WindowGroup {
      Group {
        if session.user == nil { LoginView() }
        else { HomeView() }
      }
      .environmentObject(session)
      .onOpenURL { session.completeEmailLink($0.absoluteString) }
    }
  }
}

struct LoginView: View {
  @EnvironmentObject private var session: SessionModel
  var body: some View {
    VStack(spacing: 18) {
      Text("어시핏").font(.largeTitle.bold())
      Text("한 번 로그인하면 로그아웃하기 전까지 로그인 상태가 유지돼요.")
        .font(.footnote).foregroundStyle(.secondary)
      TextField("이메일", text: $session.email)
        .textInputAutocapitalization(.never).keyboardType(.emailAddress)
        .textFieldStyle(.roundedBorder)
      Button("로그인 링크 받기") { session.sendLink() }.buttonStyle(.borderedProminent)
      Text(session.message).font(.footnote)
    }.padding(28)
  }
}

struct HomeView: View {
  @EnvironmentObject private var session: SessionModel
  var body: some View {
    NavigationStack {
      List {
        Section("영구 이용권") {
          Label("눈썹 디자인", systemImage: "eyebrow")
          Label("입술 디자인", systemImage: "mouth")
          Label("전자 동의서 작성 · 기기 저장", systemImage: "signature")
        }
        Section("VIP") {
          Label("예약 관리", systemImage: "calendar")
          Label("동의서 서버 자동 백업 · 복구", systemImage: "icloud")
          Text(session.isVIP ? "VIP 이용 중" : "월 3,300원 · 연 33,000원")
        }
      }
      .navigationTitle("어시핏")
      .toolbar { Button("로그아웃") { session.signOut() } }
    }
  }
}
