# Mobile Troubleshooting

Run `.\check-mobile-health.ps1` from the project root first. It performs local read-only checks and does not change firewall, ports, credentials, database settings, or business data.

| Symptom | Likely cause | Checks / safe fix |
|---|---|---|
| `NoRouteToHostException`, host unreachable, or timeout | Phone and computer are on different/isolated networks, stale LAN address, or firewall blocks API 8000 | Put both devices on the same trusted LAN; restart Expo in LAN mode; verify TCP 8000 and the API from the computer; permit the private/local subnet only if needed. |
| Connection refused on port 8000 | Laravel is stopped or bound only to loopback | Start the canonical backend with `--host 0.0.0.0 --port 8000`. Do not stop a process just because it owns the port; identify it first. |
| Port 8000 is occupied by a non-canonical service | Optional legacy backend or another local service owns the port | Inspect its PID/command line and resolve the conflict deliberately. The startup script refuses to kill it or select another port. |
| Android emulator cannot reach `localhost:8000` | `localhost` refers to the emulator | Use `http://10.0.2.2:8000` as the API override. |
| API works on phone but Expo bundle does not load | Metro/LAN connection issue on port 8080 | Verify Expo Metro's `/status`, scan the current QR code, and check private-LAN firewall access for TCP 8080. |
| Expo loads but API fails | Metro works, Laravel/API path or network does not | Test the API independently; Metro health is not API health. Confirm `/api/v1` routing and port 8000. |
| “Invalid API configuration” | Malformed override, unsupported path/port, missing Expo host, or loopback host on physical Android | Remove the override for automatic development resolution or use a valid origin on port 8000; restart Expo after editing `.env`. |
| Web browser reports CORS failure | Browser origin is not allowed by the canonical backend | Inspect the actual `Origin` and response headers. Preserve the existing `config/cors.php`; do not disable CORS or change it without confirming the cause. |
| HTTP 401 / session returns to sign in | Missing, expired, or revoked Sanctum token | Sign in again with an authorized coach/parent account. The app clears a token when the API returns 401. Never paste tokens into logs or chat. |
| Slow request or loading state | Backend/network delay | Check the Laravel process, MySQL reachability, and network. Safe read requests may retry a transient failure once; writes are not automatically retried to avoid duplicate records. |
| JSON parsing error | A proxy/server returned HTML or an invalid response | Inspect the HTTP status and Laravel/proxy logs locally; verify the request reaches the canonical API, not a different server. Do not treat an HTML error page as valid API data. |
| Missing image/media | URL/path or access policy mismatch | Check the API response URL and that the media host is reachable from the device. Do not expose private student files through public URLs as a workaround. |
| MySQL health check fails | Database service/configuration issue on the backend computer | Verify canonical Laravel's existing MySQL connection to `127.0.0.1:3307` and configured credentials locally. Do not put credentials in the app or expose port 3307. |

## Useful commands

```powershell
# Root project checks (read-only)
.\check-mobile-health.ps1

# Start canonical API and Metro on fixed ports
.\start-mobile.ps1

# Metro cache reset only for a diagnosed cache problem
.\start-mobile.ps1 -ClearCache

# Stop only processes recorded and verified as started by the project script
.\stop-mobile.ps1
```

Metro and API logs from the root startup script are stored under `mobile\.expo\`. Review them locally and redact personal information before sharing. Do not log passwords, tokens, student data, or other personal information.

## Limits of this verification

Local route, resolver, lint, and health checks do not prove physical-device connectivity, successful real-account login, or cross-platform data consistency. Do not claim those checks unless performed on an authorized device/account in an approved test environment. No live production writes should be used just to test connectivity.
