# Server operations

No server has been installed yet. Use these steps once there is a VPS and a domain. CI tests the scripts, but HTTPS, the `deploy` workflow and the off-site backup copy have not been tested.

## Prepare the VPS

Use Ubuntu with at least 2 GB of RAM. Point the domain to the IP address of the VPS first.

1. Install [Docker Engine](https://docs.docker.com/engine/install/ubuntu/) and `gpg`. Also install `rclone` to copy backups off the server.
2. Create a separate account for deployment, in the `docker` group, that signs in with an SSH key. Turn off password sign-in.
3. Open only the SSH port, 80 and 443 in the firewall.
4. Create the folder `/opt/motel`, owned by that account.
5. Copy [.env.example](../infra/server/.env.example) to `/opt/motel/.env`, fill in the values, then run `chmod 600` on it.

Keep a copy of `BACKUP_PASSPHRASE` and `ID_NUMBER_KEY` outside the server, in two different places:

- Without `BACKUP_PASSPHRASE`, no backup can be read.
- Without `ID_NUMBER_KEY`, the citizen ID numbers in the database and in every backup are lost. Never change it after the first tenant is entered.

## Turn on deployment in GitHub

In Settings → Environments, create `production` with these four secrets:

| Secret | Value |
| --- | --- |
| `VPS_HOST`, `VPS_USER` | Address of the VPS and the deployment account |
| `VPS_SSH_KEY` | SSH key used only for deployment |
| `VPS_KNOWN_HOSTS` | Output of `ssh-keyscan <address>`, with the fingerprint checked against the VPS |

In Settings → Secrets and variables → Actions → Variables, add `DEPLOY_ENABLED` = `true`. Then go to Actions → deploy → Run workflow.

Each deployment runs CI, builds, backs up, runs the migrations and starts the new version. If the new version does not respond, the server returns to the previous one. Migrations are not undone automatically.

## Create the first account

There is no sign-up page. After the first deployment, create the property and its support account on the VPS:

```sh
cd /opt/motel
export TAG=$(cat .release)
docker compose exec api node dist/create-property.js "<property name>" "<your name>" <phone number>
```

The command shows a temporary password once. Sign in with it and choose your own.

## Record bank transfers automatically

[SePay](https://sepay.vn) watches the bank account and tells the app about money that arrives. Use an account only for rent: every incoming transfer counts towards the SePay plan, and what has no payment code ends up in the list of unclear payments.

1. In the app, sign in with the support account and enter the bank account under Cài đặt. Only messages about this account are accepted.
2. In SePay, connect the bank account. Add a webhook for incoming money with the address `https://<domain>/api/bank/sepay`, the JSON format and HMAC-SHA256 authentication. Turn on sending again when the server answers with an error.
3. Put the secret of the webhook in `SEPAY_WEBHOOK_SECRET` and an API key in `SEPAY_API_KEY`, both in `/opt/motel/.env`. Then run the deploy workflow again.
4. Transfer a small amount with the code of a real bill, check that the bill shows it, then take the payment back in the app.

With the API key, the app compares the list of the last seven days with SePay one minute after a start and every six hours. This finds messages that never arrived. The app uses version 1 of the SePay API, because only its IDs look like those in the messages. The documents of SePay do not promise that they are equal, so the app also compares the time, amount and reference. Check this with step 4: after six hours, the same transfer must not appear a second time.

## Back up

Run `crontab -e` on the VPS to back up at 2 a.m. server time:

```cron
0 2 * * * cd /opt/motel && ./backup.sh >> backup.log 2>&1
```

Backups stay in `/opt/motel/backups` for 14 days. The app deletes the ID number of a tenant a year after they left, so do not keep older copies elsewhere either. Set `BACKUP_REMOTE` to keep another copy elsewhere, because losing the VPS also loses the copies on it.

## Restore

```sh
cd /opt/motel
./restore.sh backups/motel-20270101-020000.dump.gpg
```

The current data is not deleted. It is renamed and kept. Try a restore every three months.

## Find errors

```sh
cd /opt/motel
export TAG=$(cat .release)
docker compose ps
docker compose logs --tail 100 api
```
