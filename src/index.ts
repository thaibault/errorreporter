// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module errorreporter */
'use strict'
/* !
    region header
    [Project page](https://tsickert.com/errorreporter)

    Copyright Torben Sickert (info["~at~"]tsickert.com) 16.12.2012

    License
    -------

    This library written by Torben Sickert stands under a creative commons
    naming 4.0 international license.
    See https://creativecommons.org/licenses/by/4.0/deed.de
    endregion
*/
import type {Mapping} from 'clientnode'

import type {
    BaseLocation, ErrorHandler, Issue, IssueSpecification
} from './type'

/**
 * Determines the global context object of the current environment
 * ("globalThis", "window", "global" or "module" in that order of preference).
 * @returns Determined global context.
 */
export const determineGlobalContext: (() => typeof globalThis) = (
): typeof globalThis => {
    if (typeof globalThis === 'undefined') {
        if (typeof window === 'undefined') {
            if (typeof global === 'undefined')
                return ((typeof module === 'undefined') ? {} : module) as
                    typeof globalThis

            if ('window' in global)
                return global.window

            return global
        }

        return window
    }

    return globalThis
}

export const globalContext: typeof globalThis = determineGlobalContext()

/**
 * Global error handler which reports not ignored errors once to the configured
 * report path via a JSON post request.
 * @param errorMessage - Error message or error event.
 * @param url - Script location where the error occurred.
 * @param lineNumber - Line number where the error occurred.
 * @param columnNumber - Column number where the error occurred.
 * @param error - Error object if available.
 * @param _additionalParameter - Additional unused parameters.
 */
export const errorHandler: ErrorHandler = ((
    errorMessage: Event | string,
    url?: string,
    lineNumber?: number,
    columnNumber?: number,
    error?: Error,
    ..._additionalParameter: Array<unknown>
): void => {
    const issue: Issue = {...BROWSER_ISSUE}

    const location: BaseLocation =
        Object.prototype.hasOwnProperty.call(globalContext, 'window') &&
        Object.prototype.hasOwnProperty.call(
            globalContext.window, 'location'
        ) ?
            globalContext.window.location :
            errorHandler.location
    /*
        Sends an error report to current requested domain via ajax in JSON
        format. Supported by Chrome 13+, Firefox 6.0+, Internet Explorer 5.5+,
        Opera 11.60+, Safari 5.1+
    */
    // URL to send error messages to.
    if (!errorHandler.reportPath)
        errorHandler.reportPath = '/__error_report__'

    // Handler to call if error reporting fails.
    if (!Object.prototype.hasOwnProperty.call(errorHandler, 'failedHandler'))
        errorHandler.failedHandler = (error: unknown) => {
            if ('alert' in globalContext)
                globalContext.alert(error)
        }

    // All issues which completely match will be ignored.
    if (!Object.prototype.hasOwnProperty.call(errorHandler, 'issuesToIgnore'))
        errorHandler.issuesToIgnore = [
            /* eslint-disable max-len */
            {browser: {name: 'IE'}},
            {browser: {major: /^([1-9]|10)$/, name: 'Firefox'}},
            {errorMessage: /Access is denied/},
            {errorMessage: /Das System kann auf die Datei nicht zugreifen/},
            {errorMessage: /Der RPC-Server ist nicht verfügbar/},
            {errorMessage: 'Error loading script'},
            {errorMessage: /Für diesen Vorgang ist nicht genügend Speicher verfügbar/},
            {errorMessage: /^In den Microsoft-Interneterweiterungen ist ein interner Fehler aufgetreten\./},
            {errorMessage: /^IndexSizeError: Index or size is negative or greater than the allowed amount/},
            {errorMessage: /Nicht genügend Arbeitsspeicher/},
            {errorMessage: /^NS_ERROR[A-Z_]*:.*/},
            {errorMessage: /Permission denied to access property/},
            {errorMessage: /^QuotaExceededError:/},
            {errorMessage: /^ReferenceError: "gapi" is not defined\..*/},
            {errorMessage: 'Script error.'},
            {errorMessage: /^SecurityError/},
            {errorMessage: /TypeError: Expected argument of type object, but instead had type object/},
            {errorMessage: /^TypeError: undefined is not an object \(evaluating 'window\.__firefox__\..+'\)$/},
            {errorMessage: /Uncaught SecurityError: Failed to read the 'localStorage' property from 'Window': Access is denied/},
            {errorMessage: /Uncaught ReferenceError: ztePageScrollModule is not defined/},
            {errorMessage: 'Unbekannter Fehler'},
            {errorMessage: 'UnknownError'},
            {errorMessage: /^uncaught exception: /},
            {errorMessage: /Zugriff verweigert/}
            /* eslint-enable max-len */
        ]

    /*
        NOTE: Do not write the merged list back to avoid adding additional
        issues again on each call.
    */
    const issuesToIgnore: Array<IssueSpecification> =
        Array.isArray(errorHandler.additionalIssuesToIgnore) ?
            errorHandler.issuesToIgnore.concat(
                errorHandler.additionalIssuesToIgnore
            ) :
            errorHandler.issuesToIgnore

    // Handler to call for browser which should be ignored.
    if (!Object.prototype.hasOwnProperty.call(
        errorHandler, 'issueToIgnoreHandler'
    ))
        errorHandler.issueToIgnoreHandler = (
            issue: Issue, issueToIgnore: IssueSpecification
        ) => {
            /*
                We should avoid error message if a specific error message
                should be ignored.
            */
            if (!issueToIgnore.errorMessage)
                globalContext.alert(
                    `Your technology "${issue.technologyDescription}" to ` +
                    `display this website isn't supported any more. Please ` +
                    'upgrade your browser engine.'
                )
        }

    // Handler to call when error reporting was successful.
    if (!Object.prototype.hasOwnProperty.call(
        errorHandler, 'reportedHandler'
    ))
        errorHandler.reportedHandler = () => {
            // Do nothing.
        }

    try {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        issue.errorMessage = String(errorMessage) || 'unknown'
        /**
         * Checks recursively if given item completely matches given
         * specification where regular expressions are tested against
         * stringified values.
         * @param issueItem - Item to check.
         * @param issueItemSpecification - Specification to match against.
         * @returns A boolean indicating whether given item matches.
         */
        const matches = <
            I = Issue, IS extends Mapping<unknown> = IssueSpecification
        >(issueItem: I, issueItemSpecification: IS): boolean => {
            if (
                Object.prototype.toString.call(issueItemSpecification) ===
                    '[object Object]' &&
                Object.prototype.toString.call(issueItem) === '[object Object]'
            ) {
                for (const key of Object.keys(issueItemSpecification))
                    if (!(
                        issueItem[key as keyof I] &&
                        matches(
                            issueItem[key as keyof I],
                            issueItemSpecification[key as keyof IS] as
                                Mapping<unknown>
                        )
                    ))
                        return false

                return true
            }

            if (
                Object.prototype.toString.call(issueItemSpecification) ===
                    '[object RegExp]'
            )
                return (issueItemSpecification as unknown as RegExp)
                    .test(String(issueItem))

            return issueItemSpecification as unknown === issueItem as unknown
        }

        for (const issueToIgnore of issuesToIgnore)
            if (matches(issue, issueToIgnore)) {
                errorHandler.issueToIgnoreHandler(issue, issueToIgnore)

                return
            }

        /**
         * Converts given primitive value into its JSON representation.
         * @param value - Value to convert.
         * @returns JSON string.
         */
        const toString = (value: unknown): string => {
            if (typeof value === 'number')
                // NOTE: JSON does not know "NaN" or "Infinity".
                return isFinite(value) ? String(value) : 'null'

            if (value === null || value === undefined)
                return 'null'

            if (typeof value === 'boolean')
                return String(value)

            return '"' +
                /* eslint-disable @typescript-eslint/no-base-to-string */
                String(value)
                /* eslint-enable @typescript-eslint/no-base-to-string */
                    .replace(/\\/g, '\\\\')
                    .replace(/"/g, '\\"')
                    .replace(/\r\n|\r|\n/g, '\\n')
                    .replace(/\t/g, '\\t')
                    // eslint-disable-next-line no-control-regex
                    .replace(/[\u0000-\u001f]/g, (character: string) =>
                        '\\u' +
                        character.charCodeAt(0).toString(16).padStart(4, '0')
                    ) +
                '"'
        }

        /**
         * Serializes given value recursively into a JSON string.
         * @param value - Value to serialize.
         * @returns JSON string.
         */
        const serialize = (value: unknown): string => {
            if (
                value !== null &&
                typeof value === 'object' &&
                !(value instanceof RegExp)
            ) {
                if (Array.isArray(value)) {
                    let result = '['
                    for (const item of value) {
                        if (result !== '[')
                            result += ','
                        result += serialize(item)
                    }

                    return `${result}]`
                }

                let result = '{'
                for (const key of Object.keys(value)) {
                    if (result !== '{')
                        result += ','
                    result +=
                        `"${key}":` +
                        serialize((value as Mapping<unknown>)[key])
                }

                return `${result}}`
            }

            return toString(value)
        }

        const errorKey =
            `${errorMessage as string}#${location.href}#` +
            `${String(lineNumber)}#${String(columnNumber)}`
        if (!Object.prototype.hasOwnProperty.call(
            errorHandler.reported, errorKey
        )) {
            errorHandler.reported[errorKey] = true
            const portPrefix = location.port ? `:${location.port}` : ''
            const headers = {'Content-type': 'application/json'}
            globalContext.fetch(
                `${location.protocol}//${location.hostname}${portPrefix}` +
                errorHandler.reportPath,
                {
                    body: serialize({
                        absoluteURL: location.href,
                        columnNumber: columnNumber,
                        errorMessage: errorMessage,
                        issuesToIgnore,
                        lineNumber: lineNumber,
                        stack: error?.stack,
                        technologyDescription: issue.technologyDescription,
                        url: url,
                        userAgent: (
                            Object.prototype.hasOwnProperty.call(
                                globalContext, 'window'
                            ) &&
                            Object.prototype.hasOwnProperty.call(
                                globalContext.window, 'navigator'
                            ) &&
                            globalContext.window.navigator.userAgent ?
                                globalContext.window.navigator.userAgent :
                                'unclear'
                        )
                    }),
                    headers: Object.prototype.hasOwnProperty.call(
                        globalContext, 'Headers'
                    ) ?
                        new globalContext.Headers(headers) :
                        headers,
                    method: 'PUT'
                }
            )
                .then(errorHandler.reportedHandler)
                .catch((error: unknown) => {
                    errorHandler.failedHandler(error)
                })
        }
    } catch (error) {
        errorHandler.failedHandler(error)
    }
}) as ErrorHandler

errorHandler.location = {
    hostname: 'localhost',
    href: 'http://localhost',
    protocol: 'http:'
}

/*
    Bound reported errors to globale error handler to avoid global variable
    pollution.
*/
errorHandler.reported = {}

export const BASE_ISSUE: Issue = {
    errorMessage: '',
    technologyDescription: 'unknown',
    ua: '',

    engine: {
        name: '',
        version: ''
    },
    os: {
        name: '',
        version: ''
    }
}

export let BROWSER_ISSUE: Issue = {...BASE_ISSUE}

errorHandler.UAParser = null
if (globalThis.UAParser as unknown)
    errorHandler.UAParser =
        globalThis.UAParser as
            unknown as
            (typeof import('ua-parser-js'))['UAParser'] |
            undefined ??
        null
if (errorHandler.UAParser) {
    const {browser, engine, os, ua} = (new errorHandler.UAParser()).getResult()
    BROWSER_ISSUE = {
        ...BROWSER_ISSUE,
        browser: {
            name: browser.name || '',
            major: browser.major || '',
            version: browser.version || ''
        },
        engine: {
            name: engine.name || '',
            version: engine.version || ''
        },
        os: {
            name: os.name || '',
            version: os.version || ''
        },
        ua: ua || ''
    }
}

try {
    if (BROWSER_ISSUE.browser) {
        BROWSER_ISSUE.technologyDescription =
            `${BROWSER_ISSUE.browser.name} ${BROWSER_ISSUE.browser.major} (` +
            `${BROWSER_ISSUE.browser.version} | ${BROWSER_ISSUE.engine.name} ` +
            `${BROWSER_ISSUE.engine.version}) | ${BROWSER_ISSUE.os.name} ` +
            BROWSER_ISSUE.os.version

        if (
            BROWSER_ISSUE.device?.model &&
            BROWSER_ISSUE.device.type &&
            BROWSER_ISSUE.device.vendor
        )
            BROWSER_ISSUE.technologyDescription +=
                ` | ${BROWSER_ISSUE.device.model} ` +
                `${BROWSER_ISSUE.device.type} ${BROWSER_ISSUE.device.vendor}`
    }
} catch (error) {
    console.warn(error)
}

export default errorHandler
/**
 * Reports given global error event.
 * @param event - Error event to report.
 */
export const handleErrorEvent = (
    event: Pick<
        ErrorEvent, 'colno' | 'error' | 'filename' | 'lineno' | 'message'
    >
): void => {
    // NOTE: Error events provide the script location as "filename".
    errorHandler(
        event.message,
        event.filename,
        event.lineno,
        event.colno,
        event.error as Error
    )
}

// Register extended error handler globally.

if (globalContext.addEventListener as unknown) {
    // Handling synchronous errors and general runtime errors
    globalContext.addEventListener('error', handleErrorEvent)

    // Intercepting unhandled promise rejections (async/await)
    globalContext.addEventListener(
        'unhandledrejection',
        (event) => {
            const reason: unknown = event.reason

            if (reason instanceof Error)
                errorHandler(
                    reason.message, undefined, undefined, undefined, reason
                )
            else
                errorHandler(reason as string)
        }
    )
}
