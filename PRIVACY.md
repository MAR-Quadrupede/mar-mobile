# Privacy Policy — M.A.R. Console

**Effective date:** December 30, 2026  
**Bundle Identifier:** `it.gianlucamorello.mar`  
**Developer:** Gianluca Morello (`gianluca.morello71@gmail.com`)

## 1. Overview
**M.A.R. Console** is an operator control and telemetry application for the M.A.R. autonomous research rover. Protecting user privacy is built into the architecture of the application.

## 2. Data Collection
**M.A.R. Console does not collect, track, profile, sell, or share any personal data.**

- No analytics SDKs, advertising frameworks, or third-party tracking tools are included in the app.
- No user accounts or cloud telemetry servers operated by third parties are used.

## 3. Local Network & Device Storage
To perform its core robotics functions, the app uses:
- **Local Network Access (`NSLocalNetworkUsageDescription`)**: Used exclusively to discover and connect to the user's own Ground Station and rover over local Wi-Fi (`MAR-GROUND-STATION`) or private network endpoints configured by the operator.
- **On-Device Keychain (`expo-secure-store`)**: The Ground Station endpoint profile and operator authentication key are stored strictly locally on the user's iOS device inside the system Keychain and are sent only to the Ground Station configured by the user.
- **Over-the-Air (OTA) Updates**: Software bundle updates are fetched via Expo Updates solely to deliver application updates; no personal identifiers are collected.

## 4. Demo Mode
When using the built-in **Modalità Demo (Simulazione)**, all telemetry, LiDAR points, and control responses are simulated locally on the device without any network communication.

## 5. Contact
For any privacy-related questions, contact: **gianluca.morello71@gmail.com**
