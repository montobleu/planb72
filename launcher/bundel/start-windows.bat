@echo off
rem Start PlanB72 op Windows: kiest zelf het juiste programma.
setlocal
set ARCH=386
if /i "%PROCESSOR_ARCHITECTURE%"=="AMD64" set ARCH=amd64
if /i "%PROCESSOR_ARCHITEW6432%"=="AMD64" set ARCH=amd64
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set ARCH=arm64
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set ARCH=arm64
"%~dp0programma\planb72-start-windows-%ARCH%.exe" --map "%~dp0planb72" %*
