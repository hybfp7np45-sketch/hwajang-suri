# AssiFit iOS

Firebase project: makeupsuri-auth-test-16e83
Bundle ID: com.assifit.app
Region for customer data: asia-northeast3 (Seoul)

## Product split

- Perpetual license: eyebrow, lip, consent signing, device-local export.
- VIP monthly 3,300 KRW / yearly 33,000 KRW: reservations plus encrypted transport to Firebase and consent backup/restore.
- Billing state must be written only by a verified App Store server notification or trusted backend. The app cannot grant itself VIP.

## Build

1. Put GoogleService-Info.plist in ios/AssiFit.
2. Install XcodeGen and run: xcodegen generate
3. Select an Apple Development team.
4. Enable Associated Domains and App Attest.
5. Deploy firestore.rules and storage.rules after creating membership and entitlement documents from a trusted backend.

The Firebase iOS app is registered, but TestFlight requires the owner's Apple Developer membership and signing team.
