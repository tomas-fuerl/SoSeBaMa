# Test-only runtime; never used by the application images.
# Keep this source equal to containers/browser-runtime.json (policy-tested).
FROM mcr.microsoft.com/playwright:v1.65.0-noble@sha256:6e3fb709361521eb27161606e6da6d2674e5e89fa16516cb37d6fdd91372273d AS prepared

# Pin affected Ubuntu packages without downloading browsers or npm.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install --yes --no-install-recommends --only-upgrade \
       apt=2.8.4ubuntu0.1 libapt-pkg6.0t64=2.8.4ubuntu0.1 \
       dbus=1.14.10-4ubuntu4.2 \
       dbus-bin=1.14.10-4ubuntu4.2 \
       dbus-daemon=1.14.10-4ubuntu4.2 \
       dbus-session-bus-common=1.14.10-4ubuntu4.2 \
       dbus-system-bus-common=1.14.10-4ubuntu4.2 \
       dbus-user-session=1.14.10-4ubuntu4.2 \
       libc-bin=2.39-0ubuntu8.13 \
       libc6=2.39-0ubuntu8.13 \
       libdbus-1-3=1.14.10-4ubuntu4.2 \
       libpcre2-8-0=10.42-4ubuntu2.2 \
       login=1:4.13+dfsg1-4ubuntu3.4 \
       passwd=1:4.13+dfsg1-4ubuntu3.4 \
       bsdutils=1:2.39.3-9ubuntu6.7 \
       curl=8.5.0-2ubuntu10.17 \
       dpkg=1.22.6ubuntu6.7 \
       gcc-14-base=14.2.0-4ubuntu2~24.04.2 \
       git=1:2.43.0-1ubuntu7.5 \
       git-man=1:2.43.0-1ubuntu7.5 \
       gstreamer1.0-plugins-base=1.24.2-1ubuntu0.9 \
       gstreamer1.0-plugins-good=1.24.2-1ubuntu1.11 \
       krb5-locales=1.20.1-6ubuntu2.12 \
       libasound2-data=1.2.11-1ubuntu0.6 \
       libasound2t64=1.2.11-1ubuntu0.6 \
       libatomic1=14.2.0-4ubuntu2~24.04.2 \
       libavahi-client3=0.8-13ubuntu6.3 \
       libavahi-common-data=0.8-13ubuntu6.3 \
       libavahi-common3=0.8-13ubuntu6.3 \
       libblkid1=2.39.3-9ubuntu6.7 \
       libcups2t64=2.4.7-1.2ubuntu7.17 \
       libcurl3t64-gnutls=8.5.0-2ubuntu10.17 \
       libcurl4t64=8.5.0-2ubuntu10.17 \
       libdw1t64=0.190-1.1ubuntu0.2 \
       libelf1t64=0.190-1.1ubuntu0.2 \
       libevent-2.1-7t64=2.1.12-stable-9ubuntu2.3 \
       libexpat1=2.6.1-2ubuntu0.9 \
       libfdisk1=2.39.3-9ubuntu6.7 \
       libgcc-s1=14.2.0-4ubuntu2~24.04.2 \
       libgdk-pixbuf-2.0-0=2.42.10+dfsg-3ubuntu3.4 \
       libgdk-pixbuf2.0-common=2.42.10+dfsg-3ubuntu3.4 \
       libgfortran5=14.2.0-4ubuntu2~24.04.2 \
       libgomp1=14.2.0-4ubuntu2~24.04.2 \
       libgssapi-krb5-2=1.20.1-6ubuntu2.12 \
       libgstreamer-gl1.0-0=1.24.2-1ubuntu0.9 \
       libgstreamer-plugins-base1.0-0=1.24.2-1ubuntu0.9 \
       libgstreamer-plugins-good1.0-0=1.24.2-1ubuntu1.11 \
       libgstreamer1.0-0=1.24.2-1ubuntu0.3 \
       libharfbuzz-icu0=8.3.0-2ubuntu0.1 \
       libharfbuzz0b=8.3.0-2ubuntu0.1 \
       libicu74=74.2-1ubuntu3.3 \
       libk5crypto3=1.20.1-6ubuntu2.12 \
       libkrb5-3=1.20.1-6ubuntu2.12 \
       libkrb5support0=1.20.1-6ubuntu2.12 \
       libmount1=2.39.3-9ubuntu6.7 \
       libopenjp2-7=2.5.0-2ubuntu0.6 \
       libpango-1.0-0=1.52.1+ds-1ubuntu0.24.04.1 \
       libpangocairo-1.0-0=1.52.1+ds-1ubuntu0.24.04.1 \
       libpangoft2-1.0-0=1.52.1+ds-1ubuntu0.24.04.1 \
       libperl5.38t64=5.38.2-3.2ubuntu0.9 \
       libpython3.12-minimal=3.12.3-1ubuntu0.19 \
       libpython3.12-stdlib=3.12.3-1ubuntu0.19 \
       libsasl2-2=2.1.28+dfsg1-5ubuntu3.2 \
       libsasl2-modules=2.1.28+dfsg1-5ubuntu3.2 \
       libsasl2-modules-db=2.1.28+dfsg1-5ubuntu3.2 \
       libslang2=2.3.3-3ubuntu0.1 \
       libsmartcols1=2.39.3-9ubuntu6.7 \
       libsndfile1=1.2.2-1ubuntu5.24.04.3 \
       libspeex1=1.2.1-2ubuntu2.24.04.2 \
       libsqlite3-0=3.45.1-1ubuntu2.12 \
       libssl3t64=3.0.13-0ubuntu3.18 \
       libstdc++6=14.2.0-4ubuntu2~24.04.2 \
       libtag1v5=1.13.1-1ubuntu0.1 \
       libtag1v5-vanilla=1.13.1-1ubuntu0.1 \
       libtiff6=4.5.1+git230720-4ubuntu2.7 \
       libuuid1=2.39.3-9ubuntu6.7 \
       libxi6=2:1.8.1-1ubuntu0.2 \
       libxrender1=1:0.9.10-1.1ubuntu0.1 \
       libzstd1=1.5.5+dfsg2-2ubuntu0.1 \
       mount=2.39.3-9ubuntu6.7 \
       openssl=3.0.13-0ubuntu3.18 \
       perl=5.38.2-3.2ubuntu0.9 \
       perl-base=5.38.2-3.2ubuntu0.9 \
       perl-modules-5.38=5.38.2-3.2ubuntu0.9 \
       python3.12=3.12.3-1ubuntu0.19 \
       python3.12-minimal=3.12.3-1ubuntu0.19 \
       tar=1.35+dfsg-3ubuntu0.5 \
       util-linux=2.39.3-9ubuntu6.7 \
       wget=1.21.4-1ubuntu4.6 \
       zstd=1.5.5+dfsg2-2ubuntu0.1 \
    && rm -rf /var/lib/apt/lists /var/cache/apt /root/.npm \
       /usr/lib/node_modules /usr/local/lib/node_modules \
    && rm -f /usr/bin/npm /usr/bin/npx /usr/bin/yarn /usr/bin/yarnpkg \
       /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg

# Only Chromium is exercised here. Remove the unused Ubuntu media codecs
# before flattening, without autoremove or changes to the browser bundles.
RUN DEBIAN_FRONTEND=noninteractive apt-get purge --yes \
      gstreamer1.0-plugins-bad libgstreamer-plugins-bad1.0-0 gstreamer1.0-libav \
      libavcodec60 libavfilter9 libavformat60 libavutil58 libpostproc57 \
      libswresample4 libswscale7 \
    && apt-get check \
    && rm -rf /var/cache/apt /var/lib/apt/lists

# A FROM prepared runtime would still distribute deleted cache/log layers.
# Copy only its merged filesystem, not its history. Preserve OS package records
# and browser licences so scanners and attribution remain effective.
FROM scratch AS runtime
COPY --from=prepared / /
ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
USER 1000:1000
WORKDIR /workspace
CMD ["node", "--version"]
