# npm-staged-approver

```
npx -y npm-staged-approver
```

Make sure you're logged into npm. If `npm whoami` fails, then so
will this.

Run `npm-staged-approver` and then kick off your package staging.
It'll pop up a browser that waits until npm is ready to accept
your staged package, then approves it, causing the MFA prompt to
grab focus in the browser window, so you can biometric the
passkey, so the publish completes.
