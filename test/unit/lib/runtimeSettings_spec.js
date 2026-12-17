const should = require('should') // eslint-disable-line
const runtimeSettings = require('../../../lib/runtimeSettings')
const fs = require('fs/promises')
const path = require('path')
const os = require('os')

describe('Runtime Settings', function () {
    let TMPDIR
    before(async function () {
        TMPDIR = await fs.mkdtemp(path.join(os.tmpdir(), 'fflauncher-'))
    })
    after(async function () {
        await fs.rm(TMPDIR, { recursive: true, force: true })
    })

    async function loadSettings (content) {
        // Need to fix the node path inside the content to ensure it can find
        // the @flowfuse/nr- modules it tries to load
        // nmPath - when nr-auth is installed in our local node_modules
        const nmPath = path.normalize(path.join(__dirname, '../../../node_modules')).split(path.sep).join('/')
        // nmPath2 - when running inside flowforge-dev-env, need to go higher in the tree
        const nmPath2 = path.normalize(path.join(__dirname, '../../../../../node_modules')).split(path.sep).join('/')
        // Rewrite any requires for exports of this module
        content = content.replace(/'(@flowfuse\/nr-launcher\/.*)'/g, (match, p1) => {
            return `'${require.resolve(p1).split(path.sep).join('/')}'`
        })
        content = `module.paths.unshift('${nmPath}', '${nmPath2}'); ${content}`
        const fn = path.normalize(path.join(TMPDIR, `${Math.random().toString(36).substring(2)}.js`)).split(path.sep).join('/')
        await fs.writeFile(fn, content)
        return require(fn)
    }

    describe('getSettingsFile', function () {
        it('default settings are valid', async function () {
            const result = runtimeSettings.getSettingsFile({
                baseURL: 'https://BASEURL',
                forgeURL: 'https://FORGEURL'
            })
            const settings = await loadSettings(result)
            settings.should.not.have.property('credentialSecret')
            settings.should.not.have.property('httpAdminRoot')
            settings.should.not.have.property('ui') // dashboardUI
            settings.should.not.have.property('disableEditor')
            settings.should.not.have.property('nodesDir')
            settings.should.have.property('editorTheme')
            settings.editorTheme.should.have.property('theme', 'forge-light')
            settings.editorTheme.should.have.property('page')
            settings.editorTheme.page.should.have.property('title', 'FlowFuse')
            settings.editorTheme.page.should.not.have.property('favicon')
            settings.editorTheme.should.have.property('header')
            settings.editorTheme.header.should.have.property('title', 'FlowFuse')
            settings.editorTheme.header.should.have.property('url')
            settings.editorTheme.should.have.property('logout')
            settings.editorTheme.logout.should.have.property('redirect')
            settings.editorTheme.should.have.property('codeEditor')
            settings.editorTheme.codeEditor.should.have.property('lib', 'monaco')

            settings.should.have.property('nodesExcludes', [])
            settings.should.have.property('externalModules')
            settings.externalModules.should.not.have.property('autoInstall')
            settings.externalModules.should.have.property('palette')
            settings.externalModules.palette.should.have.property('allowInstall', true)
            settings.externalModules.palette.should.have.property('allowUpload', false)
            settings.externalModules.palette.should.have.property('denyList', [])
            settings.externalModules.palette.should.have.property('allowList', ['*'])
            settings.externalModules.should.have.property('modules')
            settings.externalModules.modules.should.have.property('allowInstall', true)
            settings.externalModules.modules.should.have.property('denyList', [])
            settings.externalModules.modules.should.have.property('allowList', ['*'])
            settings.should.have.property('functionExternalModules', true)

            // Default should not have editorTheme.library as it is an EE feature
            settings.editorTheme.should.not.have.property('library')

            settings.should.have.property('flowforge')
            settings.flowforge.should.have.property('forgeURL')
            settings.flowforge.should.have.property('teamID')
            settings.flowforge.should.have.property('projectID')
            settings.flowforge.should.not.have.property('projectLink')

            settings.should.not.have.property('httpNodeAuth')
            settings.should.not.have.property('httpNodeMiddleware')
            settings.should.not.have.property('apiMaxLength')
            settings.should.not.have.property('debugMaxLength')
        })
        it('includes ee-only settings when license applied', async function () {
            const result = runtimeSettings.getSettingsFile({
                licenseType: 'ee',
                credentialSecret: 'foo',
                nodesDir: ['a', 'b'],
                baseURL: 'https://BASEURL',
                forgeURL: 'https://FORGEURL',
                auditURL: 'AUDITURL',
                teamID: 'TEAMID',
                clientID: 'CLIENTID',
                clientSecret: 'CLIENTSECRET',
                projectID: 'PROJECTID',
                projectToken: 'PROJECTTOKEN',
                storageURL: 'STORAGEURL',
                broker: {
                    url: 'BROKERURL',
                    username: 'BROKERUSERNAME',
                    password: 'BROKERPASSWORD'
                },
                settings: {
                    httpAdminRoot: '/red',
                    dashboardUI: '/dash',
                    dashboardClientIpHeader: 'x-real-ip',
                    disableEditor: true,
                    codeEditor: 'ace',
                    theme: 'forge-dark',
                    apiMaxLength: '123',
                    debugMaxLength: '456',
                    page: {
                        title: 'PAGE_TITLE',
                        favicon: 'PAGE_FAVICON'
                    },
                    header: {
                        title: 'HEADER_TITLE',
                        url: 'HEADER_URL'
                    },
                    palette: {
                        allowInstall: false,
                        nodesExcludes: 'abc,def',
                        allowList: ['a', 'b', 'c'],
                        denyList: ['1', '2', '3']
                    },
                    modules: {
                        allowInstall: false,
                        allowList: ['ma', 'mb', 'mc'],
                        denyList: ['m1', 'm2', 'm3']
                    }
                }
            })

            const settings = await loadSettings(result)
            settings.should.have.property('credentialSecret', 'foo')
            settings.should.have.property('httpAdminRoot', '/red')
            settings.should.have.property('ui')
            settings.ui.should.have.property('path', '/dash')
            settings.ui.should.have.property('maxHttpBufferSize', 123)
            settings.ui.should.have.property('clientIpHeader', 'x-real-ip')
            settings.ui.should.have.property('middleware')
            settings.ui.middleware.should.be.an.Array().and.have.length(1)
            ;(typeof settings.ui.middleware[0]).should.equal('function')
            settings.should.have.property('disableEditor', true)
            settings.should.have.property('apiMaxLength', '123')
            settings.should.have.property('debugMaxLength', 456)

            settings.should.have.property('httpStorage', {
                projectID: 'PROJECTID',
                baseURL: 'STORAGEURL',
                token: 'PROJECTTOKEN'
            })

            settings.logging.should.have.property('auditLogger')
            settings.logging.auditLogger.should.have.property('loggingURL', 'AUDITURL')
            settings.logging.auditLogger.should.have.property('projectID', 'PROJECTID')
            settings.logging.auditLogger.should.have.property('token', 'PROJECTTOKEN')

            settings.should.have.property('nodesDir', ['a', 'b'])
            settings.should.have.property('editorTheme')
            settings.editorTheme.should.have.property('theme', 'forge-dark')
            settings.editorTheme.should.have.property('page')
            settings.editorTheme.page.should.have.property('title', 'PAGE_TITLE')
            settings.editorTheme.page.should.have.property('favicon', 'PAGE_FAVICON')
            settings.editorTheme.should.have.property('header')
            settings.editorTheme.header.should.have.property('title', 'HEADER_TITLE')
            settings.editorTheme.header.should.have.property('url', 'HEADER_URL')
            settings.editorTheme.should.have.property('logout')
            settings.editorTheme.logout.should.have.property('redirect')
            settings.editorTheme.should.have.property('codeEditor')
            settings.editorTheme.codeEditor.should.have.property('lib', 'ace')

            // Should not have editorTheme.library as it is an EE feature but the feature flag wasn't set
            settings.editorTheme.should.have.property('library')
            settings.editorTheme.library.sources.should.have.length(1)
            settings.editorTheme.library.sources[0].should.have.property('type', 'flowfuse-blueprint-library')

            settings.should.have.property('nodesExcludes', ['abc', 'def'])

            settings.should.have.property('externalModules')
            settings.externalModules.should.not.have.property('autoInstall')

            settings.externalModules.should.have.property('palette')
            settings.externalModules.palette.should.have.property('allowInstall', false)
            settings.externalModules.palette.should.have.property('allowUpload', false)
            settings.externalModules.palette.should.have.property('allowList', ['a', 'b', 'c'])
            settings.externalModules.palette.should.have.property('denyList', ['1', '2', '3'])

            settings.externalModules.should.have.property('modules')
            settings.externalModules.modules.should.have.property('allowInstall', false)
            settings.externalModules.modules.should.have.property('allowList', ['ma', 'mb', 'mc'])
            settings.externalModules.modules.should.have.property('denyList', ['m1', 'm2', 'm3'])
            settings.should.have.property('functionExternalModules', false)

            settings.should.have.property('flowforge')
            settings.flowforge.should.have.property('forgeURL', 'https://FORGEURL')
            settings.flowforge.should.have.property('teamID', 'TEAMID')
            settings.flowforge.should.have.property('projectID', 'PROJECTID')

            // Should not have projectLink as it is an EE feature but the feature flag wasn't set
            settings.flowforge.should.not.have.property('projectLink')
        })
        it('passes the instance token to the time-series nodes only when the feature is on', async function () {
            const withFeature = await loadSettings(runtimeSettings.getSettingsFile({
                baseURL: 'https://BASEURL',
                forgeURL: 'https://FORGEURL',
                projectToken: 'PROJECTTOKEN',
                features: { timeseries: true }
            }))
            withFeature.flowforge.should.have.property('timeseries', { token: 'PROJECTTOKEN' })
            const withoutFeature = await loadSettings(runtimeSettings.getSettingsFile({
                baseURL: 'https://BASEURL',
                forgeURL: 'https://FORGEURL',
                projectToken: 'PROJECTTOKEN',
                features: {}
            }))
            withoutFeature.flowforge.should.not.have.property('timeseries')
        })

        it('does not include projectLink if licenseType not ee', async function () {
            const result = runtimeSettings.getSettingsFile({
                // licenseType: 'ee', << no license type
                credentialSecret: 'foo',
                nodesDir: ['a', 'b'],
                baseURL: 'https://BASEURL',
                forgeURL: 'https://FORGEURL',
                auditURL: 'AUDITURL',
                teamID: 'TEAMID',
                clientID: 'CLIENTID',
                clientSecret: 'CLIENTSECRET',
                projectID: 'PROJECTID',
                projectToken: 'PROJECTTOKEN',
                storageURL: 'STORAGEURL',
                broker: {
                    url: 'BROKERURL',
                    username: 'BROKERUSERNAME',
                    password: 'BROKERPASSWORD'
                },
                settings: {
                    httpAdminRoot: '/red',
                    disableEditor: true,
                    codeEditor: 'ace',
                    theme: 'forge-dark',
                    page: {
                        title: 'PAGE_TITLE',
                        favicon: 'PAGE_FAVICON'
                    },
                    header: {
                        title: 'HEADER_TITLE',
                        url: 'HEADER_URL'
                    },
                    palette: {
                        allowInstall: false,
                        nodesExcludes: 'abc,def',
                        allowList: ['a', 'b', 'c'],
                        denyList: ['1', '2', '3']
                    },
                    modules: {
                        allowInstall: false,
                        allowList: ['ma', 'mb', 'mc'],
                        denyList: ['m1', 'm2', 'm3']
                    }
                }
            })

            const settings = await loadSettings(result)

            settings.should.have.property('flowforge')
            settings.flowforge.should.have.property('forgeURL', 'https://FORGEURL')
            settings.flowforge.should.have.property('teamID', 'TEAMID')
            settings.flowforge.should.have.property('projectID', 'PROJECTID')
            settings.flowforge.should.not.have.property('projectLink')
        })
    })
    describe('settings values are written as data', function () {
        const keys = []
        const inject = (key) => {
            keys.push(key)
            return `x' + (globalThis.__inj_${key} = 1) + '" + (globalThis.__inj_${key} = 1) + "`
        }
        const build = (settings) => runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectID: 'PROJECTID',
            nodeRedVersion: '4.0.0',
            settings
        })
        const injected = () => keys.filter(k => globalThis[`__inj_${k}`] !== undefined)

        afterEach(function () {
            keys.forEach(k => { delete globalThis[`__inj_${k}`] })
            keys.length = 0
        })

        it('string settings are not evaluated', async function () {
            const values = {
                httpAdminRoot: inject('adminRoot'),
                dashboardUI: inject('dashboard'),
                dashboardClientIpHeader: inject('clientIpHeader'),
                codeEditor: inject('codeEditor'),
                apiMaxLength: inject('apiMax'),
                page: { title: inject('pageTitle'), favicon: inject('favicon') },
                header: { title: inject('headerTitle'), url: inject('headerUrl') },
                httpNodeCORS: { enabled: true, origin: inject('origin'), GET: true }
            }
            const settings = await loadSettings(build(values))
            injected().should.eql([])
            settings.should.have.property('httpAdminRoot', values.httpAdminRoot)
            settings.ui.should.have.property('path', values.dashboardUI)
            settings.ui.should.have.property('clientIpHeader', values.dashboardClientIpHeader)
            settings.should.have.property('apiMaxLength', values.apiMaxLength)
            settings.httpNodeCors.should.have.property('origin', values.httpNodeCORS.origin)
            settings.editorTheme.codeEditor.should.have.property('lib', values.codeEditor)
            settings.editorTheme.page.should.have.property('title', values.page.title)
            settings.editorTheme.page.should.have.property('favicon', values.page.favicon)
            settings.editorTheme.header.should.have.property('title', values.header.title)
            settings.editorTheme.header.should.have.property('url', values.header.url)
        })

        it('theme is not evaluated', async function () {
            const theme = inject('theme')
            const settings = await loadSettings(build({ theme }))
            injected().should.eql([])
            settings.editorTheme.should.have.property('theme', theme)
        })

        it('boolean settings are not evaluated', async function () {
            keys.push('bool')
            const value = '(globalThis.__inj_bool = 1, true)'
            const settings = await loadSettings(build({
                disableEditor: value,
                palette: { allowInstall: value },
                modules: { allowInstall: value }
            }))
            injected().should.eql([])
            settings.should.have.property('disableEditor', false)
            settings.externalModules.palette.should.have.property('allowInstall', false)
            settings.externalModules.modules.should.have.property('allowInstall', false)
            settings.should.have.property('functionExternalModules', false)
        })

        it('debugMaxLength is only written as a number', async function () {
            keys.push('dbg')
            const settings = await loadSettings(build({ debugMaxLength: '1000 + ((globalThis.__inj_dbg = 1), 0)' }))
            injected().should.eql([])
            settings.should.not.have.property('debugMaxLength')

            const valid = await loadSettings(build({ debugMaxLength: '456' }))
            valid.should.have.property('debugMaxLength', 456)
        })
    })
    describe('forge-common editor scripts', function () {
        const baseConfig = (theme) => ({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectID: 'PROJECTID',
            launcherVersion: '1.2.3',
            settings: theme === undefined ? {} : { theme }
        })
        const scriptNames = (settings) => (settings.editorTheme.page.scripts || []).map(s => path.basename(s))

        it('loads platform and branding scripts for a FlowFuse theme', async function () {
            const settings = await loadSettings(runtimeSettings.getSettingsFile(baseConfig('forge-light')))
            scriptNames(settings).should.eql(['forge-platform.js', 'forge-branding.js'])
        })
        it('loads platform and branding scripts when no theme is set (theme: None)', async function () {
            const settings = await loadSettings(runtimeSettings.getSettingsFile(baseConfig('')))
            scriptNames(settings).should.eql(['forge-platform.js', 'forge-branding.js'])
        })
        it('loads only the platform script for a non-FlowFuse (OEM) theme', async function () {
            const settings = await loadSettings(runtimeSettings.getSettingsFile(baseConfig('oem-custom-theme')))
            scriptNames(settings).should.eql(['forge-platform.js'])
        })
        it('exposes flowfuse-common settings to the editor regardless of theme', async function () {
            const settings = await loadSettings(runtimeSettings.getSettingsFile(baseConfig('oem-custom-theme')))
            settings.should.have.property('flowfuse-common')
            settings['flowfuse-common'].should.have.property('launcherVersion', '1.2.3')
            settings['flowfuse-common'].should.have.property('projectURL', 'https://FORGEURL/instance/PROJECTID')
        })
    })
    it('includes httpNodeAuth if user/pass provided', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                httpNodeAuth: { user: 'fred', pass: 'secret' }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('httpNodeAuth')
        settings.httpNodeAuth.should.eql({ user: 'fred', pass: 'secret' })
        settings.should.not.have.property('httpNodeMiddleware')
    })
    it('includes httpNodeMiddleware if flowforge-user auth type set', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                httpNodeAuth: { type: 'flowforge-user' }
            }
        })
        try {
            const settings = await loadSettings(result)
            settings.should.not.have.property('httpNodeAuth')
            settings.should.have.property('httpNodeMiddleware')
            settings.httpNodeMiddleware.should.be.an.Array()
            ;(typeof settings.httpNodeMiddleware[0]).should.equal('function')
            ;(typeof settings.httpNodeMiddleware[1]).should.equal('function')
            settings.should.have.property('ui')
            settings.ui.should.not.have.property('path')
            settings.ui.should.have.property('middleware')
            settings.ui.middleware.should.be.an.Array().and.have.length(3)
            ;(typeof settings.ui.middleware[0]).should.equal('function')
            ;(typeof settings.ui.middleware[1]).should.equal('function')
            ;(typeof settings.ui.middleware[2]).should.equal('function') // CSP middleware
            // calling the CSP middleware function should add the baseline CSP header & call next
            const headers = {}
            let nextCalled = false
            const res = {
                set: function (header, value) {
                    headers[header] = value
                }
            }
            const next = function () {
                nextCalled = true
            }
            settings.ui.middleware[2]({}, res, next)
            headers.should.have.property('Content-Security-Policy', 'frame-ancestors \'self\' https://FORGEURL')
            nextCalled.should.equal(true)
        } catch (err) {
            console.error(err)
            // Temporary fix as this module will not be found when running in CI
            // until we publish the release of the new nr-auth module.
            err.toString().should.match(/Cannot find module '@flowfuse\/nr-auth\/middleware'/)
        }
    })
    it('includes httpNodeMiddleware if flowforge-user auth type set and dashboard ui set', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardUI: '/foo',
                httpNodeAuth: { type: 'flowforge-user' }
            }
        })
        try {
            const settings = await loadSettings(result)
            settings.should.have.property('ui')
            settings.ui.should.have.property('path', '/foo')
            settings.ui.should.have.property('middleware')
            settings.ui.middleware.should.be.an.Array().and.have.length(3)
            ;(typeof settings.ui.middleware[0]).should.equal('function')
            ;(typeof settings.ui.middleware[1]).should.equal('function')
            ;(typeof settings.ui.middleware[2]).should.equal('function') // CSP middleware
            // calling the CSP middleware function should add the baseline CSP header & call next
            const headers = {}
            let nextCalled = false
            const res = {
                set: function (header, value) {
                    headers[header] = value
                }
            }
            const next = function () {
                nextCalled = true
            }
            settings.ui.middleware[2]({}, res, next)
            headers.should.have.property('Content-Security-Policy', 'frame-ancestors \'self\' https://FORGEURL')
            nextCalled.should.equal(true)
        } catch (err) {
            // Temporary fix as this module will not be found when running in CI
            // until we publish the release of the new nr-auth module.
            err.toString().should.match(/Cannot find module '@flowfuse\/nr-auth\/middleware'/)
        }
    })
    it('includes httpNodeMiddleware and dashboard iFrame middleware if flowforge-user auth type set and dashboard ui set to be loaded into iFrame', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardUI: '/foo',
                httpNodeAuth: { type: 'flowforge-user' },
                dashboardIFrame: true
            }
        })

        const settings = await loadSettings(result)
        settings.should.have.property('ui')
        settings.ui.should.have.property('path', '/foo')
        settings.ui.should.have.property('middleware')
        settings.ui.middleware.should.be.an.Array().and.have.length(3)
        ;(typeof settings.ui.middleware[0]).should.equal('function')
        ;(typeof settings.ui.middleware[1]).should.equal('function')
        ;(typeof settings.ui.middleware[2]).should.equal('function') // iFrame middleware
        // calling the middleware function should add the CSP header & call next
        const headers = {}
        let nextCalled = false
        const res = {
            set: function (header, value) {
                headers[header] = value
            }
        }
        const next = function () {
            nextCalled = true
        }
        settings.ui.middleware[2]({}, res, next)
        headers.should.have.property('Content-Security-Policy', 'frame-ancestors *')
        nextCalled.should.equal(true)
    })
    it('includes only dashboard iFrame middleware if flowforge-user auth type is not set and dashboard ui set to be loaded into iFrame', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardUI: '/foo',
                dashboardIFrame: true
            }
        })

        const settings = await loadSettings(result)
        settings.should.have.property('ui')
        settings.ui.should.have.property('path', '/foo')
        settings.ui.should.have.property('middleware')
        settings.ui.middleware.should.be.an.Array().and.have.length(1)
        ;(typeof settings.ui.middleware[0]).should.equal('function') // iFrame middleware
        // calling the middleware function should add the CSP header & call next
        const headers = {}
        let nextCalled = false
        const res = {
            set: function (header, value) {
                headers[header] = value
            }
        }
        const next = function () {
            nextCalled = true
        }
        settings.ui.middleware[0]({}, res, next)
        headers.should.have.property('Content-Security-Policy', 'frame-ancestors *')
        nextCalled.should.equal(true)
    })
    it('includes baseline CSP middleware when dashboardUI is set without auth or iFrame', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardUI: '/foo'
            }
        })

        const settings = await loadSettings(result)
        settings.should.have.property('ui')
        settings.ui.should.have.property('path', '/foo')
        settings.ui.should.have.property('middleware')
        settings.ui.middleware.should.be.an.Array().and.have.length(1)
        ;(typeof settings.ui.middleware[0]).should.equal('function') // CSP middleware
        // calling the middleware function should add the baseline CSP header & call next
        const headers = {}
        let nextCalled = false
        const res = {
            set: function (header, value) {
                headers[header] = value
            }
        }
        const next = function () {
            nextCalled = true
        }
        settings.ui.middleware[0]({}, res, next)
        headers.should.have.property('Content-Security-Policy', 'frame-ancestors \'self\' https://FORGEURL')
        nextCalled.should.equal(true)
    })
    it('includes dashboard clientIpHeader when it is the only dashboard setting', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardClientIpHeader: 'x-forwarded-for'
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('ui')
        settings.ui.should.have.property('clientIpHeader', 'x-forwarded-for')
        settings.ui.should.not.have.property('path')
    })

    it('does not include dashboard clientIpHeader when it is empty', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                dashboardUI: '/ui',
                dashboardClientIpHeader: ''
            }
        })
        const settings = await loadSettings(result)
        settings.ui.should.not.have.property('clientIpHeader')
    })

    it('includes HA settings when enabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            licenseType: 'ee',
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            features: {
                projectComms: true
            },
            settings: {
                ha: {
                    replicas: 2
                }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('disableEditor', true)
        settings.flowforge.should.have.property('projectLink')
        settings.flowforge.projectLink.should.have.property('useSharedSubscriptions', true)
    })
    it('includes include subflow export is enabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            licenseType: 'ee',
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            features: {
                projectComms: true,
                teamNPM: true
            },
            settings: {
                ha: {
                    replicas: 2
                }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge')
        settings.flowforge.should.have.property('subflowExport')
        settings.flowforge.subflowExport.should.have.property('enabled', true)
    })
    it('includes shared library when feature flag set', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            features: {
                'shared-library': true
            },
            settings: {}
        })
        const settings = await loadSettings(result)
        settings.editorTheme.should.have.property('library')
    })
    it('includes project comms when feature flag set', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'PROJECTTOKEN',
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            features: {
                projectComms: true
            },
            settings: {}
        })
        const settings = await loadSettings(result)
        settings.flowforge.should.have.property('projectLink')
        settings.flowforge.projectLink.should.have.property('token', 'PROJECTTOKEN')
        settings.flowforge.projectLink.should.have.property('broker')
        settings.flowforge.projectLink.broker.should.have.property('url', 'BROKERURL')
        settings.flowforge.projectLink.broker.should.have.property('username', 'BROKERUSERNAME')
        settings.flowforge.projectLink.broker.should.have.property('password', 'BROKERPASSWORD')
        settings.flowforge.projectLink.should.not.have.property('useSharedSubscriptions')
    })
    it('passes the schemas settings through with the instance token when enabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'PROJECTTOKEN',
            schemas: {
                enabled: true,
                extra: 'EXTRA'
            },
            settings: {}
        })
        const settings = await loadSettings(result)
        settings.flowforge.should.have.property('schemas')
        settings.flowforge.schemas.should.have.property('enabled', true)
        settings.flowforge.schemas.should.have.property('extra', 'EXTRA')
        settings.flowforge.schemas.should.have.property('token', 'PROJECTTOKEN')
    })
    it('does not include schemas settings when schemas are disabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'PROJECTTOKEN',
            schemas: {
                enabled: false
            },
            settings: {}
        })
        const settings = await loadSettings(result)
        settings.flowforge.should.not.have.property('schemas')
    })
    it('does not include schemas settings when the platform sends none', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'PROJECTTOKEN',
            features: {
                schemas: true
            },
            settings: {}
        })
        const settings = await loadSettings(result)
        settings.flowforge.should.not.have.property('schemas')
    })
    it('sets catalogue when EE and setting is present', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            licenseType: 'ee',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            }
        })
        const settings = await loadSettings(result)
        settings.editorTheme.should.have.property('palette')
        settings.editorTheme.palette.should.have.property('catalogues').and.be.an.Array()
        settings.editorTheme.palette.catalogues.should.have.length(3)
        settings.editorTheme.palette.catalogues[0].should.eql('foo')
        settings.editorTheme.palette.catalogues[1].should.eql('bar')
        settings.editorTheme.palette.catalogues[2].should.eql('baz')
    })
    it('ignores catalogue entries when NOT EE and setting is present', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            // licenseType: 'ee', << no license type
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            }
        })
        const settings = await loadSettings(result)
        settings.editorTheme.should.have.property('palette')
        settings.editorTheme.palette.should.have.property('catalogues').and.be.an.Array()
        settings.editorTheme.palette.catalogues.should.have.length(1)
        settings.editorTheme.palette.catalogues[0].should.not.eql('foo') // will be NR default catalogue
    })
    it('includes assistant settings when enabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            assistant: {
                enabled: true,
                requestTimeout: 12345
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.have.property('assistant')
        settings.flowforge.assistant.should.have.property('enabled', true)
        settings.flowforge.assistant.should.have.property('url', 'https://FORGEURL/api/v1/assistant/')
        settings.flowforge.assistant.should.have.property('token', 'ffxxx_1234567890')
        settings.flowforge.assistant.should.have.property('requestTimeout', 12345)
        settings.flowforge.assistant.should.have.property('mcp')
        settings.flowforge.assistant.mcp.should.have.property('enabled', true) // defaults to true when not explicitly set
        settings.flowforge.assistant.should.have.property('completions')
        settings.flowforge.assistant.completions.should.have.property('enabled', true) // defaults to true when not explicitly set
    })
    it('disables assistant settings when config has disabled it', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            assistant: {
                enabled: true,
                requestTimeout: 12345,
                mcp: {
                    enabled: false
                },
                completions: {
                    enabled: false
                }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.have.property('assistant')
        settings.flowforge.assistant.should.have.property('enabled', true)
        settings.flowforge.assistant.should.have.property('mcp')
        settings.flowforge.assistant.mcp.should.have.property('enabled', false)
        settings.flowforge.assistant.should.have.property('completions')
        settings.flowforge.assistant.completions.should.have.property('enabled', false)
    })
    it('includes assistant completions settings when enabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            assistant: {
                enabled: true,
                requestTimeout: 12345,
                mcp: {
                    enabled: true
                },
                completions: {
                    enabled: true,
                    modelUrl: 'https://FORGEURL/api/v1/assistant/assets/completions/model.json',
                    vocabularyUrl: 'https://FORGEURL/api/v1/assistant/assets/completions/vocabulary.json'
                }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.have.property('assistant')
        settings.flowforge.assistant.should.have.property('enabled', true)
        settings.flowforge.assistant.should.have.property('completions')
        settings.flowforge.assistant.completions.should.have.property('enabled', true)
        settings.flowforge.assistant.completions.should.have.property('modelUrl', 'https://FORGEURL/api/v1/assistant/assets/completions/model.json')
        settings.flowforge.assistant.completions.should.have.property('vocabularyUrl', 'https://FORGEURL/api/v1/assistant/assets/completions/vocabulary.json')
    })
    it('includes httpNodeCors', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            settings: {
                httpNodeCORS: {
                    enabled: true,
                    origin: '*',
                    GET: true,
                    POST: true,
                    PUT: true,
                    HEAD: true,
                    DELETE: false
                }
            }
        })
        const settings = await loadSettings(result)
        settings.should.have.property('httpNodeCors')
        settings.httpNodeCors.should.have.property('origin', '*')
        settings.httpNodeCors.should.have.property('methods', 'GET,POST,PUT,HEAD')
    })
    it('Does not include mqttNodes settings when teamBroker feature is disabled', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            projectID: 'abcdefgh-1234-abcd-ef12-aa11bb22cc33',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            features: {
                teamBroker: false
            },
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            mqttNodes: {
                linked: true,
                username: 'instance:abcdefgh-1234-abcd-ef12-aa11bb22cc33'
            }

        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.not.have.property('mqttNodes')
    })
    it('Does not include mqttNodes settings when broker settings are not provided', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            projectID: 'abcdefgh-1234-abcd-ef12-aa11bb22cc33',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            features: {
                teamBroker: true
            },
            broker: null,
            mqttNodes: {
                linked: true,
                username: 'instance:abcdefgh-1234-abcd-ef12-aa11bb22cc33'
            }

        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.not.have.property('mqttNodes')
    })
    it('includes mqttNodes settings when valid settings are provided', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            projectID: 'abcdefgh-1234-abcd-ef12-aa11bb22cc33',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            features: {
                teamBroker: true
            },
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            mqttNodes: {
                linked: true
            }

        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.have.property('mqttNodes')
        settings.flowforge.mqttNodes.should.have.property('featureEnabled', true)
        settings.flowforge.mqttNodes.should.have.property('token', 'ffxxx_1234567890')
        settings.flowforge.mqttNodes.should.have.property('broker').and.be.an.Object()
        settings.flowforge.mqttNodes.broker.should.have.property('url', 'BROKERURL')
        settings.flowforge.mqttNodes.broker.should.have.property('username', 'instance:abcdefgh-1234-abcd-ef12-aa11bb22cc33')
        settings.flowforge.mqttNodes.broker.should.have.property('password', 'BROKERPASSWORD')
    })
    it('mqttNodes settings for username and password can be overridden when provided', async function () {
        const result = runtimeSettings.getSettingsFile({
            baseURL: 'https://BASEURL',
            forgeURL: 'https://FORGEURL',
            projectToken: 'ffxxx_1234567890',
            projectID: 'abcdefgh-1234-abcd-ef12-aa11bb22cc33',
            settings: {
                palette: {
                    catalogue: ['foo', 'bar', 'baz']
                }
            },
            features: {
                teamBroker: true
            },
            broker: {
                url: 'BROKERURL',
                username: 'BROKERUSERNAME',
                password: 'BROKERPASSWORD'
            },
            mqttNodes: {
                linked: true,
                username: 'instance:xxxx-yyyyy-zzzzz',
                password: 'different-password'
            }

        })
        const settings = await loadSettings(result)
        settings.should.have.property('flowforge').and.be.an.Object()
        settings.flowforge.should.have.property('mqttNodes')
        settings.flowforge.mqttNodes.should.have.property('featureEnabled', true)
        settings.flowforge.mqttNodes.should.have.property('token', 'ffxxx_1234567890')
        settings.flowforge.mqttNodes.should.have.property('broker').and.be.an.Object()
        settings.flowforge.mqttNodes.broker.should.have.property('url', 'BROKERURL')
        settings.flowforge.mqttNodes.broker.should.have.property('username', 'instance:xxxx-yyyyy-zzzzz')
        settings.flowforge.mqttNodes.broker.should.have.property('password', 'different-password')
    })
})
