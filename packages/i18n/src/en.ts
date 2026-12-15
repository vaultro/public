/**
 * English translations
 */

export interface Translation {
  card?: {
    title?: string; subtitle?: string; settingsHint?: string; infoTitle?: string; info?: string;
    notRegistered?: string; registerHint?: string; register?: string; registering?: string;
    password?: string; pin?: string; puk?: string; registered?: string; registeredTitle?: string;
    status?: string; statusActive?: string; statusLost?: string; version?: string;
    activateTitle?: string; activateHint?: string; network?: string; token?: string;
    selectToken?: string; activate?: string; deactivate?: string; active?: string;
    activated?: string; deactivated?: string; changePinTitle?: string; currentPin?: string;
    newPin?: string; changePin?: string; pinChanged?: string; revoke?: string; revoked?: string;
    error?: string; success?: string; payWithCard?: string; pinForPayment?: string; prepareAll?: string; biometricFailed?: string;
    feeEstimateUnavailable?: string;
  };
  preview?: {
    title?: string;
    reviewDescription?: string;
    method?: string;
    destination?: string;
    balanceChange?: string;
    networkFee?: string;
    serviceFee?: string;
    approvals?: string;
    noApprovals?: string;
    methodTransfer?: string;
    methodSwap?: string;
    methodBridge?: string;
    methodPay?: string;
    methodJackpot?: string;
    approvalTitle?: string;
    approvalEmpty?: string;
    revokeApproval?: string;
    approvalRevoked?: string;
    riskInfinite?: string;
    riskLarge?: string;
    riskBounded?: string;
    delegationTitle?: string;
    delegationActive?: string;
    delegationPlain?: string;
    delegationRemove?: string;
    delegationRemoved?: string;
    delegationWarning?: string;
    simulationOk?: string;
    simulationPending?: string;
    simulationUnavailable?: string;
  };
  common: {
    hideBalance?: string;
    showBalance?: string;
    scrollDown?: string;
    stablecoin?: string;
    confirm?: string;
    cancel?: string;
    continue?: string;
    back?: string;
    next?: string;
    save?: string;
    delete?: string;
    edit?: string;
    copy?: string;
    copied?: string;
    close?: string;
    loading?: string;
    error?: string;
    success?: string;
    warning?: string;
    sent?: string;
    received?: string;
    speedUp?: string;
    speedUpSuccess?: string;
    speedUpFailed?: string;
    speedUpSubmitted?: string;
    txPendingTitle?: string;
    txPendingBody?: string;
    txPendingRelayerBody?: string;
    txPendingAction?: string;
    amount_sent?: string;
    amount_received?: string;
    from?: string;
    to?: string;
    from_chain?: string;
    to_chain?: string;
    transaction_id?: string;
    source_tx?: string;
    dest_tx?: string;
    mode?: string;
    invalidAmount?: string;
    updateRequired?: string;
    updateDescription?: string;
    updateButton?: string;
    offline?: string;
    offlineTitle?: string;
    offlineDescription?: string;
    retryConnection?: string;
    checkingConnection?: string;
    backAgainToExit?: string;
    viewOnExplorer?: string;
    wallet_account?: string;
    received_colon?: string;
    destination?: string;
    estimatedValue?: string;
    rpcNotConfigured?: string;
    noAccountConnected?: string;
    addressCopied?: string;
    securityEnforcement?: string;
    done?: string;
    verified?: string;
    network?: string;
    comingSoon?: string;
    serviceUnavailable?: string;
    totalBalance?: string;
    totalEstimated?: string;
    share_receipt?: string;
  };
  wallet: {
    title?: string;
    create?: string;
    createWallet?: string;
    import?: string;
    importWallet?: string;
    unlock?: string;
    unlockWallet?: string;
    lock?: string;
    password?: string;
    confirmPassword?: string;
    enterPassword?: string;
    createPassword?: string;
    passwordMismatch?: string;
    incorrectPassword?: string;
    confirm?: string;
    cancel?: string;
    next?: string;
    back?: string;
    finish?: string;
    copied?: string;
    copy?: string;
    loading?: string;
    error?: string;
    success?: string;
    balance?: string;
    favorites?: string;
    assets?: string;
    transactions?: string;
    nfts?: string;
    activity?: string;
    noActivity?: string;
    viewExplorer?: string;
    addToken?: string;
    manage?: string;
    accountSelector?: string;
    importMnemonic?: string;
    mnemonicLabel?: string;
    mnemonicPlaceholder?: string;
    mnemonicDesc?: string;
    passwordDesc?: string;
    passwordTooShort?: string;
    enterPasswordPlaceholder?: string;
    confirmPasswordPlaceholder?: string;
    failedToCreate?: string;
    connectHardware?: string;
    connectHardwareDesc?: string;
  };
  mnemonic: {
    title?: string;
    description?: string;
    warning?: string;
    confirmTitle?: string;
    confirmDescription?: string;
    placeholder?: string;
    invalidMnemonic?: string;
    confirmPrompt?: string;
    loseAccessWarning?: string;
    writtenDownWarning?: string;
    neverShareWarning?: string;
  };
  accounts: {
    title?: string;
    addAccount?: string;
    addDescription?: string;
    editDescription?: string;
    export?: string;
    importAccount?: string;
    accountName?: string;
    balance?: string;
    address?: string;
    copyAddress?: string;
    viewOnExplorer?: string;
    privateKey?: string;
    exportPrivateKey?: string;
    removeAccount?: string;
    deriveNew?: string;
    importPrivateKey?: string;
    deriveDescription?: string;
    enterPrivateKey?: string;
    invalidPrivateKey?: string;
    pleaseEnterPrivateKey?: string;
    accountAdded?: string;
    accountAlreadyExists?: string;
    accountAlreadyExistsDescription?: string;
    deriveUnavailableDescription?: string;
    accountImported?: string;
    accountRemoved?: string;
    cannotRemoveLast?: string;
    lastAccountWarning?: string;
    confirmRemove?: string;
    notAvailableForNative?: string;
    exportFailed?: string;
    createAccount?: string;
    adding?: string;
    active?: string;
    imported?: string;
    noAccounts?: string;
    addYourFirst?: string;
    neverShare?: string;
    copyPrivateKey?: string;
    editNameTitle?: string;
    editNameDesc?: string;
    profileSetupTitle?: string;
    profileSetupDescription?: string;
    profileSetupContinue?: string;

    cannotRemovePrimary?: string;
    nameLabel?: string;
    namePlaceholder?: string;
    save?: string;
    nameUpdated?: string;
    emojiColorLabel?: string;
    importMnemonic?: string;
    mnemonicLabel?: string;
    mnemonicPlaceholder?: string;
    mnemonicDesc?: string;
    manage?: string;
    accountSelector?: string;
    customImage?: string;
    uploadImage?: string;
    avatar?: string;
    emojiLabel?: string;
    emojiPlaceholder?: string;
    useEmoji?: string;
    mnemonicTab?: string;
    pkShort?: string;
    switchedTo?: string;
    principal?: string;
    derived?: string;
    connectDevice?: string;
    connecting?: string;
    connectingTo?: string;
    verifyOnDevice?: string;
    linkAccount?: string;
    hardwareWallet?: string;
  };
  recovery: {
    active?: string;
    notActive?: string;
    title?: string;
    setupDisabled?: string;
    setup: {
      title?: string;
      description?: string;
      addressPlaceholder?: string;
      addRecovery?: string;
      threshold?: string;
      of?: string;
      recommended?: string;
      thresholdDescription?: string;
      activate?: string;
      setupSummary?: string;
      paymentAsset?: string;
      serviceFee?: string;
      totalToPay?: string;
      agreeText?: string;
      insufficientBalance?: string;
      activateProtection?: string;
      settingUp?: string;
      configureMinRecovery?: string;
      updateProtection?: string;
    };
    approval: {
      checkStatus?: string;
      enterAddress?: string;
      inputPlaceholder?: string;
      verifyButton?: string;
      networkPrefix?: string;
      approved?: string;
      alreadyApproved?: string;
      approveButton?: string;
      title?: string;
      invalidRequest?: string;
      requestInfo?: string;
      recoveringAccount?: string;
      authorizedRecipient?: string;
      warningDesc?: string;
      securityCheck?: string;
      confirmButton?: string;
      successTitle?: string;
      successDesc?: string;
      description?: string;
    };
    status: {
      protected?: string;
      notProtected?: string;
      active?: string;
      notActive?: string;
    };
    list: {
      title?: string;
    };
    management: {
      title?: string;
      description?: string;
      active?: string;
      active_subtitle?: string;
      recoveryInProgress?: string;
      recoveryInProgressSubtitle?: string;
      save?: string;
      securityNoteTitle?: string;
      securityNoteDesc?: string;
    };
    add: {
      placeholder?: string;
      button?: string;
      confirm?: string;
    };
    threshold: {
      change?: string;
    };
    errors: {
      noValidRecoverys?: string;
      duplicateRecoverys?: string;
      cannotAddSelf?: string;
      thresholdTooHigh?: string;
      noAddr?: string;
      noProtection?: string;
      accountNotProtectedDesc?: string;
      requestNotFound?: string;
      notAuthorizedDesc?: string;
      missingLostAccount?: string;
      initiationFailed?: string;
      executionFailed?: string;
      noSeedFound?: string;
      noSessionFound?: string;
    };
    manual: {
      title?: string;
      description?: string;
      account?: string;
      network?: string;
      lookup?: string;
      lookupOther?: string;
    };
    recovery: {
      title?: string;
      description?: string;
      enterAccount?: string;
      accountPlaceholder?: string;
      checkStatus?: string;
      pending?: string;
      executable?: string;
      execute?: string;
      findAccount?: string;
      findAccountDesc?: string;
      lostAddressLabel?: string;
      findRecoverysButton?: string;
      protectionFound?: string;
      protectionFoundDesc?: string;
      requestApprovals?: string;
      linkCopied?: string;
      sendToRecovery?: string;
      approvalStatus?: string;
      requiredApprovals?: string;
      waitingForSignatures?: string;
      waitingForApprovals?: string;
      continueToRecovery?: string;
      initiateRecoveryDesc?: string;
      startRecovery?: string;
      initiateDelay?: string;
      initiateDelayDesc?: string;
      safetyNote?: string;
      payFeesWithTokens?: string;
      processing?: string;
      initiate24hButton?: string;
      cancelledToast?: string;
      newOwner?: string;
      approvals?: string;
      cancelButton?: string;
      success?: string;
      walletRestored?: string;
      bypassTimeout?: string;
      totalDue?: string;
      unauthorizedWarning?: string;
      securityDelayActive?: string;
      paymentTitle?: string;
      paymentSubtitle?: string;
      unlockAccount?: string;
      readyToUnlock?: string;
      freeUnlockDesc?: string;
      unlockNow?: string;
      finalizingTitle?: string;
      finalizingDesc?: string;
      fallbackTitle?: string;
      fallbackDesc?: string;
      partialTitle?: string;
      partialDesc?: string;
      pendingTitle?: string;
      pendingDesc?: string;
      payAndRestore?: string;
      insufficientBalanceTitle?: string;
      insufficientBalanceDesc?: string;
      cancelledSuccessDesc?: string;
      securityWindow?: string;
      copyLink?: string;
      recoveryInitiated?: string;
      recoveryInitiatedDesc?: string;
      failedToStart?: string;
      recoveryExecuted?: string;
      recoveryExecutedDesc?: string;
      executionFailed?: string;
      accessRestored?: string;
      accessRestoredDesc?: string;
      // Cancel Page
      cancelTitle?: string;
      cancelWarningTitle?: string;
      cancelWarningDesc?: string;
      paymentMethod?: string;
      confirmCancel?: string;
      cancelling?: string;
      feeEstimate?: string;
      approvalsLabel?: string;
      totalFound?: string;
      totalToDeduct?: string;
      accessDenied: {
        title?: string;
        subtitle?: string;
        desc?: string;
        protocolTitle?: string;
        itemLocked?: string;
        itemCancel?: string;
        backButton?: string;
        deviceBinding?: string;
        notFound?: string;
        recognized?: string;
        importBackup?: string;
        restoredTitle?: string;
        restoredDesc?: string;
        errorTitle?: string;
        errorDesc?: string;
      };
    };
    socialRecovery: {
      title?: string;
      description?: string;
    };
    guardianKits?: {
      title?: string;
      description?: string;
      warning?: string;
      generateKits?: string;
      generatedTitle?: string;
      generatedDesc?: string;
      pendingActivation?: string;
      readyTitle?: string;
      readyDesc?: string;
      downloadAll?: string;
      collectDesc?: string;
      importFiles?: string;
      pastePlaceholder?: string;
      addPasted?: string;
      loaded?: string;
      required?: string;
      wrongAccount?: string;
      wrongNetwork?: string;
      conflictingShare?: string;
      mismatchedKits?: string;
      invalidKit?: string;
      fileTooLarge?: string;
    };
    securityNote: {
      title?: string;
      titleActive?: string;
      description?: string;
      descriptionActive?: string;
    };
  };
  networks?: {
    title?: string;
    ethereum?: string;
    bsc?: string;
    polygon?: string;
    arbitrum?: string;
    optimism?: string;
    base?: string;
    avalanche?: string;
    addNetwork?: string;
    editNetwork?: string;
    removeNetwork?: string;
    networkName?: string;
    rpcUrl?: string;
    chainId?: string;
    symbol?: string;
    blockExplorer?: string;
    showTestnets?: string;
    networkSwitched?: string;
    fillAllFields?: string;
    networkUpdated?: string;
    networkExists?: string;
    networkAdded?: string;
    networkRemoved?: string;
    modifyConfig?: string;
    addCustomRpc?: string;
  };
  transactions: {
    title?: string;
    transfer?: string;
    receive?: string;
    swap?: string;
    bridge?: string;
    recovery?: string;
    approve?: string;
    contract?: string;
    history?: string;
    pending?: string;
    confirmed?: string;
    failed?: string;
    recipient?: string;
    amount?: string;
    gas?: string;
    total?: string;
    max?: string;
    customGas?: string;
    transactionFee?: string;
    estimatedTime?: string;
    gaslessFee?: string;
    insufficientBalance?: string;
    insufficientGas?: string;
    signing?: string;
    submitting?: string;
    confirmingData?: string;
    failedTryAgain?: string;
  };
  scanner: {
    title?: string;
    instruction?: string;
    notSupported?: string;
    notSupportedDesc?: string;
    cameraError?: string;
    cameraErrorDesc?: string;
  };
  home: {
    title?: string;
    tokens?: string;
    activity?: string;
    bridge?: string;
    addToken?: string;
    balance?: string;
  };
  tokenSelector: {
    title?: string;
    subtitle?: string;
    searchPlaceholder?: string;
    importTokens?: string;
    addCustomToken?: string;
    tokenContractAddress?: string;
    addToken?: string;
    adding?: string;
    noTokens?: string;
    trySearching?: string;
    searching?: string;
    addCustomTokenDescription?: string;
    popularTokens?: string;
    favorites?: string;
    globalBadge?: string;
    hideToken?: string;
    selectAction?: string;
    tokenAddedSuccess?: string;
    tokenNotFoundOnNetwork?: string;
  };
  activity: {
    empty?: string;
    emptySub?: string;
    justNow?: string;
    ago?: string;
    sent?: string;
    received?: string;
    contract?: string;
    unknown?: string;
  };
  swap: {
    title?: string;
    from?: string;
    to?: string;
    selectToken?: string;
    enterAmount?: string;
    insufficientBalance?: string;
    minReceived?: string;
    estimatedReceived?: string;
    priceImpact?: string;
    slippage?: string;
    fee?: string;
    route?: string;
    balance?: string;
    estTime?: string;
    router?: string;
    vaultroFee?: string;
    gaslessFee?: string;
    gasCost?: string;
    free?: string;
    totalFees?: string;
    gaslessMode?: string;
    required?: string;
    noGasNeeded?: string;
    normalMode?: string;
    approving?: string;
    executing?: string;
    confirmed?: string;
    processing?: string;
    gettingQuote?: string;
    swapBtn?: string;
    details?: string;
    approveNeededForGasless?: string;
    approveBtn?: string;
    unavailable?: string;
    notAvailableForNative?: string;
    serviceDisabled?: string;
    includedGasFee?: string;
    includedVaultroFee?: string;
    slippageTitle?: string;
    slippageDesc?: string;
    slippageCustom?: string;
    slippageHighWarning?: string;
    refreshIn?: string;
  };
  transfer: {
    transfer?: string;
    gaslessMode?: string;
    required?: string;
    noGasNeeded?: string;
    normalMode?: string;
    transactionSummary?: string;
    networkFee?: string;
    vaultroFee?: string;
    vaultroGasless?: string;
    vaultroFeeGasless?: string;
    recipientReceives?: string;
    transactionSpeed?: string;
    slow?: string;
    standard?: string;
    fast?: string;
    insufficientGasGasless?: string;
    review?: string;
    approving?: string;
    transferring?: string;
    enterRecipientFirst?: string;
    enterValidRecipientMax?: string;
    recipient?: string;
    recipientPlaceholder?: string;
    phishingTitle?: string;
    phishingLinkTitle?: string;
    phishingInvalidUrl?: string;
    phishingHttp?: string;
    phishingHomograph?: string;
    phishingIp?: string;
    phishingTyposquat?: string;
    phishingInvalidAddress?: string;
    phishingSimilarContact?: string;
    contacts?: string;
    contactsDescription?: string;
    contactsEmpty?: string;
    saveContact?: string;
    contactName?: string;
    contactSaved?: string;
    useContact?: string;
    removeContact?: string;
    amount?: string;
    max?: string;
    mode?: string;
    gasless?: string;
    normal?: string;
    security?: string;
    protected?: string;
    calculatingFee?: string;
    calculating?: string;
    totalFee?: string;
    viewDetails?: string;
    hideDetails?: string;
    noNativeTokenNeeded?: string;
    gaslessFeeBreakdown?: string;
    serviceFee?: string;
    vaultroGas?: string;
    breakdown?: string;
  };
  bridge: {
    bridgeFee?: string;
    vaultroFee?: string;
    gaslessServiceFee?: string;
    findingRoute?: string;
    started?: string;
    pleaseSign?: string;
    collectingFee?: string;
    bridging?: string;
    insufficientGas?: string;
    feesIncluded?: string;
    includedVaultroFee?: string;
    includedGasFee?: string;
    enterAmount?: string;
    confirming?: string;
    selectChain?: string;
    serviceDisabled?: string;
  };
  unlock: {
    passwordPlaceholder?: string;
    button?: string;
    unlocking?: string;
    errorEmpty?: string;
    errorIncorrect?: string;
    biometricFailed?: string;
    forgotPassword?: string;
    needHelp?: string;
    support?: string;
  };
  loading: {
    message?: string;
    brand?: string;
    initializing?: string;
    processing?: string;
    signing?: string;
    bundling?: string;
    confirming?: string;
    signingData?: string;
    bundlingData?: string;
    confirmingData?: string;
    processingData?: string;
  };
  tokenDetail: {
    title?: string;
    priceChart?: string;
    yourBalance?: string;
    marketDetails?: string;
    yourActivity?: string;
    network?: string;
    contract?: string;
    decimals?: string;
    standard?: string;
    marketCap?: string;
    volume24h?: string;
    priceChange24h?: string;
    high24h?: string;
    low24h?: string;
    circulatingSupply?: string;
    totalSupply?: string;
    ath?: string;
    atl?: string;
    buy?: string;
    swap?: string;
    transfer?: string;
    receive?: string;
    priceUnavailable?: string;
    nativeToken?: string;
    chartUnavailable?: string;
    chartLoadFailed?: string;
    hours24?: string;
    range1d?: string;
    range7d?: string;
    range30d?: string;
    range1y?: string;
    hideToken?: string;
  };
  errors: {
    userRejected?: string;
    unauthorized?: string;
    unsupportedMethod?: string;
    invalidInput?: string;
    transactionFailed?: string;
    networkError?: string;
    insufficientGas?: string;
    unknownError?: string;
    walletLocked?: string;
    gaslessNotSupportedForNative?: string;
    gaslessUnavailable?: string;
    insufficientBalanceSymbol?: string;
    insufficientNativeForGas?: string;
    reduceAmount?: string;
    failedToGetQuote?: string;
    insufficientFundsDesc?: string;
    noRouteFound?: string;
    bridgeFailed?: string;
    gaslessFeeTokenBlocked?: string;
    gaslessFeeTokenNoLiquidity?: string;
    gaslessRouteUnavailableAfterFees?: string;
    hardwareGaslessOneTimeApprove?: string;
    recoverySetupNotSupportedForHardware?: string;
  };
  /**
   * Public relayer error codes. Keep every phrase short, friendly and
   * actionable: no provider names, addresses, stack traces or raw errors.
   */
  errorCodes?: {
    FEE_TOKEN_LIQUIDITY_UNAVAILABLE?: string;
    FEE_TOKEN_COOLDOWN_ACTIVE?: string;
    FEE_TOKEN_BLOCKED?: string;
    FEE_TOKEN_PENDING_LIMIT?: string;
    HARDWARE_ONE_TIME_APPROVE_REQUIRED?: string;
    EIP7702_AUTHORIZATION_REQUIRED?: string;
    UNSUPPORTED_SETTLEMENT_TOKEN?: string;
    CHAIN_NOT_SUPPORTED?: string;
    INVALID_INTENT?: string;
    INVALID_INTENT_SELECTOR?: string;
    INVALID_INTENT_TARGET?: string;
    INTENT_EXPIRED?: string;
    INTENT_REORGED?: string;
    RATE_LIMITED?: string;
    IDEMPOTENCY_CONFLICT?: string;
    SIGNATURE_INVALID?: string;
    RECOVERY_NOT_READY?: string;
    RECOVERY_EXPIRED?: string;
    NOTIFICATION_DISABLED?: string;
    SERVICE_UNAVAILABLE?: string;
    INTERNAL_ERROR?: string;
    UNKNOWN?: string;
  };
  success: {
    transaction_completed?: string;
    transfer_completed?: string;
    swap_completed?: string;
    bridge_completed?: string;
    tx_recorded?: string;
  };
  receive: {
    title?: string;
    scanInstruction?: string;
    yourAddress?: string;
    copy?: string;
    copied?: string;
    share?: string;
    shareTitle?: string;
    shareText?: string;
    onlyTransferWarning?: string;
    addressCopied?: string;
    copyFailed?: string;
    qrCodeError?: string;
    qrCodeFailed?: string;
  };
  history: {
    title?: string;
    searchPlaceholder?: string;
    noTransactions?: string;
    from?: string;
    to?: string;
    all?: string;
    transfer?: string;
    receive?: string;
    pay?: string;
    store?: string;
    swap?: string;
    bridge?: string;
    jackpot?: string;
    jackpotTicketPurchased?: string;
    approve?: string;
    revoke?: string;
    contract?: string;
    unknown?: string;
    other?: string;
    invest?: string;
    justNow?: string;
    ago?: string;
    minutesShort?: string;
    hoursShort?: string;
    refresh?: string;
    syncComplete?: string;
    syncFailed?: string;
    recovery?: string;
    confirmed?: string;
    pending?: string;
    confirming?: string;
    failed?: string;
    paid?: string;
    cancelled?: string;
    expired?: string;
    loadMore?: string;
    loadingMore?: string;
  };
  settings: {
    title?: string;
    general?: string;
    security?: string;
    networks?: string;
    about?: string;
    language?: string;
    currency?: string;
    theme?: string;
    light?: string;
    dark?: string;
    auto?: string;
    changePassword?: string;
    exportVault?: string;
    resetWallet?: string;
    lockOnClose?: string;
    lockOnCloseDesc?: string;
    lockOnCloseActive?: string;
    autoLockDelay?: string;
    autoLockDelayDesc?: string;
    autoLockImmediate?: string;
    autoLock1Minute?: string;
    autoLock5Minutes?: string;
    autoLock10Minutes?: string;
    autoLock15Minutes?: string;
    biometricRecovery?: string;
    biometricRecoveryDesc?: string;
    biometricSetup?: string;
    biometricSetupDesc?: string;
    biometricSetupAction?: string;
    biometricSetupSuccess?: string;
    biometricSetupSuccessDesc?: string;
    biometricSetupFailed?: string;
    biometricPasswordIncorrect?: string;
    showTestnets?: string;
    showTestnetsDesc?: string;
    addCustomNetwork?: string;
    activeNetworks?: string;
    revealTitle?: string;
    revealWarning?: string;
    revealSelect?: string;
    seedPhrase?: string;
    seedDesc?: string;
    importedAccountNoSeed?: string;
    privateKey?: string;
    privKeyDesc?: string;
    yourSeed?: string;
    yourPrivKey?: string;
    seedWarning?: string;
    privKeyWarning?: string;
    copyClipboard?: string;
    securityAlertTitle?: string;
    securityAlertDescription?: string;
    reveal?: string;
    revealing?: string;
    // Change Password Dialog
    changePasswordTitle?: string;
    changePasswordDesc?: string;
    currentPassword?: string;
    newPassword?: string;
    confirmNewPassword?: string;
    currentPasswordPlaceholder?: string;
    newPasswordPlaceholder?: string;
    confirmNewPasswordPlaceholder?: string;
    passwordChanged?: string;
    passwordChangedDesc?: string;
    passwordChangeFailed?: string;
    // Reset Wallet Dialog
    resetWarningTitle?: string;
    resetWarningBackup?: string;
    resetWarningUndone?: string;
    resetConfirmType?: string;
    resetPlaceholder?: string;
    resetCancel?: string;
    resetConfirm?: string;
    resetCancelled?: string;
    resetCancelledDesc?: string;
    resetDesc?: string;
    walletReset?: string;
    walletResetDesc?: string;
    resetFailed?: string;
    dangerZone?: string;
    notifications?: string;
    notificationsDesc?: string;
    notificationsPermission?: string;
    notificationsStatusGranted?: string;
    notificationsStatusDenied?: string;
    notificationsStatusUnsupported?: string;
    notificationsStatusPrompt?: string;
    notificationsPermissionNeeded?: string;
    notificationsPermissionDenied?: string;
    notificationsPermissionPrompt?: string;
    notificationsDevice?: string;
    notificationsEnabled?: string;
    notificationsEnabledDesc?: string;
    notificationSetupTitle?: string;
    notificationSetupDescription?: string;
    notificationSetupEnable?: string;
    notificationSetupSkip?: string;
    notificationSetupContinue?: string;
    notificationSetupWalletTitle?: string;
    notificationSetupWalletDesc?: string;
    notificationSetupJackpotTitle?: string;
    notificationSetupJackpotDesc?: string;
    notificationSetupOfficialTitle?: string;
    notificationSetupOfficialDesc?: string;
    notificationsDisabled?: string;
    notificationsDisabledDesc?: string;
    notificationsLiveDesc?: string;
    notificationsUnsupportedDesc?: string;
    notificationsPermissionHelp?: string;
    notificationsTransfers?: string;
    notificationsSwaps?: string;
    notificationsBridges?: string;
    notificationsRecovery?: string;
    notificationsJackpot?: string;
    notificationsStoreSales?: string;
    notificationsInvoiceStatus?: string;
    notificationsSecurity?: string;
    notificationsSendTest?: string;
    notificationsTestSent?: string;
    notificationsTestSentDesc?: string;
    notificationsUpdateFailed?: string;
    notificationsConnectedDevices?: string;
    notificationsConnectedDevicesDesc?: string;
    notificationsDevicesEmpty?: string;
    notificationsThisDevice?: string;
    notificationsPushChannel?: string;
    notificationsLocalChannel?: string;
    notificationsDeviceActive?: string;
    notificationsDeviceInactive?: string;
    notificationsLastSeen?: string;
    notificationsConnectedOn?: string;
    notificationsDisconnectDevice?: string;
    notificationsDisconnectOthers?: string;
    notificationsDisconnectDeviceDesc?: string;
    notificationsDisconnectOthersDesc?: string;
    notificationsDisconnectConfirm?: string;
    notificationsDeviceDisconnected?: string;
    notificationsOtherDevicesDisconnected?: string;
    notificationsDisconnectFailed?: string;
    notificationsDevicesLoadFailed?: string;
    helpSupport?: string;
    helpSupportDesc?: string;
    helpCenter?: string;
    contactSupport?: string;
    privacyPolicy?: string;
    termsOfService?: string;
    appVersion?: string;
    performanceMode?: string;
    performanceModeDesc?: string;
    performanceAuto?: string;
    performanceFull?: string;
    performanceLite?: string;
    performanceUltraLite?: string;
    performanceAutoDesc?: string;
    performanceFullDesc?: string;
    performanceLiteDesc?: string;
    performanceUltraLiteDesc?: string;
    performanceDetected?: string;
    performanceActive?: string;
    premium?: string;
    saveChanges?: string;
    bloqueio?: string;
    recovery?: string;
  };
  notificationsCenter: {
    unreadCount?: string;
    allCaughtUp?: string;
    openAll?: string;
    markAllRead?: string;
    empty?: string;
    emptyDesc?: string;
    unread?: string;
    detailTitle?: string;
    missing?: string;
    toggleBalances?: string;
  };
  importToken: {
    title?: string;
    searchPlaceholder?: string;
    loading?: string;
    noTokens?: string;
    imported?: string;
    import?: string;
    addCustom?: string;
    customTitle?: string;
    customDesc?: string;
    close?: string;
  };
  announcements: {
    actionLabel?: string;
  };
  navigation: {
    home?: string;
    transfer?: string;
    receive?: string;
    swap?: string;
    bridge?: string;
    history?: string;
    all?: string;
    moreOptions?: string;
    todos?: string;
    settings?: string;
    pay?: string;
    store?: string;
  };
  welcome: {
    subtitle?: string;
    createDesc?: string;
    importDesc?: string;
    recoverDesc?: string;
    termsAgreement?: string;
  };
  createWallet: {
    confirmTitle?: string;
  };
  importWallet: {
    tabMnemonic?: string;
    tabPrivateKey?: string;
    description?: string;
    invalidMnemonicLength?: string;
    invalidPrivateKeyFormat?: string;
    failedToImport?: string;
    mnemonicInputLabel?: string;
    mnemonicInputPlaceholder?: string;
    privateKeyInputPlaceholder?: string;
    wordsEntered?: string;
  };
  localReset: {
    title?: string;
    subtitle?: string;
    targetAccount?: string;
    authorizedSession?: string;
    verifyIdentity?: string;
    createNewPassword?: string;
    updatePassword?: string;
    securedTitle?: string;
    securedDesc?: string;
    backToUnlock?: string;
    moreAccounts?: string;
    hardcoreTitle?: string;
    hardcoreDesc?: string;
    wipeAndRestore?: string;
    retryBiometric?: string;
    lockedFor?: string;
    retryIn?: string;
    biometricUnavailable?: string;
    biometricUnavailableDesc?: string;
  };
  store?: {
    title?: string;
    configTitle?: string;
    configDesc?: string;
    storeName?: string;
    storeHandle?: string;
    storeLogo?: string;
    category?: string;
    save?: string;
    sell?: string;
    receive?: string;
    amount?: string;
    success?: string;
    waiting?: string;
    paymentReceived?: string;
    categoryGeneral?: string;
    categoryFood?: string;
    categoryRetail?: string;
    categoryServices?: string;
    serviceDisabled?: string;
    storeNameRequired?: string;
    profileUpdated?: string;
    copyPaymentLink?: string;
    paymentLinkCopied?: string;
    txHashLabel?: string;
    copyTxHash?: string;
    txHashCopied?: string;
    viewOnExplorer?: string;
    copyTxLink?: string;
    txLinkCopied?: string;
    reopenInvoice?: string;
    viewReceipt?: string;
    cancelPayment?: string;
    salesTotal?: string;
    salesPaid?: string;
    salesPending?: string;
    salesStatuses?: string;
    invoiceHistoryTitle?: string;
    invoiceHistoryCount?: string;
    dateFrom?: string;
    dateTo?: string;
    noInvoiceHistory?: string;
    noInvoiceHistoryDesc?: string;
    openAmountInvoice?: string;
    expiresAt?: string;
    cancelInvoice?: string;
    invoiceCancelled?: string;
    invoiceCancelFailed?: string;
    nfcUnavailableTitle?: string;
    nfcUnavailableDescription?: string;
  };
  payments?: {
    pay?: string;
    payingTo?: string;
    confirmPay?: string;
    success?: string;
    merchantVerified?: string;
    unknownMerchant?: string;
    nfcNotSupported?: string;
    serviceDisabled?: string;
    nfcScanning?: string;
    payToLabel?: string;
    orPayToLabel?: string;
    payValueLabel?: string;
    nfcTitle?: string;
    nfcDescription?: string;
    nfcCancel?: string;
    biometricScanning?: string;
    biometricSuccess?: string;
    biometricFailed?: string;
    biometricInstruction?: string;
    biometricSubInstruction?: string;
    payWithStablecoin?: string;
    payNow?: string;
    scanQr?: string;
    tapNfc?: string;
    verifying?: string;
    nfcActive?: string;
    waitForPayerTap?: string;
    loadingTokens?: string;
    scanToPay?: string;
    nfcSimulationTitle?: string;
    nfcSimulationDesc?: string;
    nfcTagReadTitle?: string;
    nfcTagReadDesc?: string;
    nfcReadErrorTitle?: string;
    nfcReadErrorDesc?: string;
    nfcFailedTitle?: string;
    nfcFailedDesc?: string;
    cameraError?: string;
    selectStablecoin?: string;
    confirmPaymentOf?: string;
    targetPlaceholder?: string;
    noStoresYet?: string;
    inviteMerchants?: string;
    invoicePaid?: string;
    invoiceExpired?: string;
    invoiceExpiredDesc?: string;
  };
  stablecoins?: {
    totalBalance?: string;
  };
  jackpot?: {
    title?: string;
    subtitle?: string;
    play?: string;
    ticketPrice?: string;
    drawInterval?: string;
    buyTicket?: string;
    yourTickets?: string;
    poolContribution?: string;
    activeTicket?: string;
    jackpotFee?: string;
    nextDraw?: string;
    winningNumbers?: string;
    totalValue?: string;
    round?: string;
    selectNumbers?: string;
    luckyNumbers?: string;
    history?: string;
    howItWorks?: string;
    howItWorksDesc?: string;
    drawingSoon?: string;
    congratulations?: string;
    winner?: string;
    noWinner?: string;
    drawPending?: string;
    refundsAvailable?: string;
    claimRefund?: string;
    refundClaimed?: string;
    refundGasNotice?: string;
    ticketsPurchased?: string;
    insufficientFunds?: string;
    numbersRange?: string;
    exactMatch?: string;
    agreeText?: string;
    insufficientBalance?: string;
    serviceDisabled?: string;
    serviceFee?: string;
    gaslessFee?: string;
    historyTitle?: string;
    myTickets?: string;
    drawResults?: string;
    viewFullHistory?: string;
    playAgain?: string;
    lastDraw?: string;
    prizeValue?: string;
    noPastDraws?: string;
    waitingDraw?: string;
    select6Numbers?: string;
    calculatingFees?: string;
    totalWinners?: string;
    hitsLabel?: string;
    noWinnersShort?: string;
    paidValues?: string;
    prizePool?: string;
    winnersCount?: string;
    tier6Desc?: string;
    tier5Desc?: string;
    tier4Desc?: string;
    accumulatedNotice?: string;
    accumulatedRealTime?: string;
    viewContract?: string;
    activeTickets?: string;
    potentialWin?: string;
    chance?: string;
  };
  status?: {
    title?: string;
    serverRelayer?: string;
    serverRpc?: string;
    serverPrice?: string;
    serverAggregator?: string;
    operational?: string;
    degraded?: string;
    checking?: string;
    infrastructure?: string;
    footer?: string;
    openService?: string;
  };
  uiShared?: {
    nativeToken?: string;
    native?: string;
    prizeClaimed?: string;
    prizeClaimedDesc?: string;
    claimFailed?: string;
    unableToClaim?: string;
    unclaimedPrizes?: string;
    roundLabel?: string;
    claiming?: string;
    claim?: string;
    stalePendingRemoved?: string;
    replacedBySpeedUp?: string;
    currencyUsd?: string;
    currencyEur?: string;
    currencyBrl?: string;
    currencyGbp?: string;
    currencyTry?: string;
    currencyMxn?: string;
    currencyArs?: string;
    currencyIdr?: string;
    currencyInr?: string;
    currencyKrw?: string;
    currencyJpy?: string;
    currencyBtc?: string;
    noStablesFound?: string;
    accountAvatarAlt?: string;
    unknownNetwork?: string;
    accountSecurity?: string;
    storeLogo?: string;
    webBrowser?: string;
  };
}

export const en: Translation = {
  card: {
    prepareAll: 'Prepare all Pay tokens',
    payWithCard: 'Pay with card',
    biometricFailed: 'Biometric confirmation failed',
    pinForPayment: 'Card password (6 digits)',
    title: 'Card',
    subtitle: 'NFC card bound to this wallet',
    settingsHint: 'Register, activate and block your contactless card',
    infoTitle: 'How it works',
    info: 'The card holds the same key as this wallet. The card password stays in the chip. Network and token activation is required before paying.',
    notRegistered: 'No card registered',
    registerHint: 'Approach the card, set its password and PUK, and confirm with your wallet password.',
    register: 'Register card',
    registering: 'Registering...',
    password: 'Wallet password',
    pin: 'Card password (6 digits)',
    puk: 'PUK unlock code (12 digits)',
    registered: 'Card registered',
    registeredTitle: 'Registered card',
    status: 'Status',
    statusActive: 'Active',
    statusLost: 'Blocked',
    version: 'Applet version',
    activateTitle: 'Networks and tokens',
    activateHint: 'Activate gasless payments for a network/token pair.',
    feeEstimateUnavailable: 'A reliable cost estimate is not available before setup.',
    network: 'Network',
    token: 'Token',
    selectToken: 'Select token',
    activate: 'Activate',
    deactivate: 'Deactivate',
    active: 'active',
    activated: 'Activation saved',
    deactivated: 'Activation removed',
    changePinTitle: 'Change PIN',
    currentPin: 'Current card password',
    newPin: 'New card password',
    changePin: 'Change PIN',
    pinChanged: 'Card password changed on the chip',
    revoke: 'Block card',
    revoked: 'Card blocked',
    error: 'Could not complete the card operation',
    success: 'Done',
  },
  status: {
    title: 'Network Status',
    serverRelayer: 'Relayer Server',
    serverRpc: 'RPC Server',
    serverPrice: 'Price Server',
    serverAggregator: 'Aggregator Gateway',
    operational: 'Operational',
    degraded: 'Degraded',
    checking: 'Checking...',
    infrastructure: 'Vaultro Infrastructure',
    footer:
      'All systems are monitored 24/7. Status indicators reflect real-time operational availability across the decentralized Vaultro network.',
    openService: 'Open service',
  },
  uiShared: {
    nativeToken: 'Native Token',
    native: 'Native',
    prizeClaimed: 'Prize claimed',
    prizeClaimedDesc: 'The jackpot prize was transferred to your wallet.',
    claimFailed: 'Claim failed',
    unableToClaim: 'Unable to claim this prize.',
    unclaimedPrizes: 'Unclaimed prizes',
    roundLabel: 'Round #{round}',
    claiming: 'Claiming...',
    claim: 'Claim',
    stalePendingRemoved: 'Stale pending transaction removed.',
    replacedBySpeedUp: 'Replaced by speed-up',
    currencyUsd: 'US Dollar',
    currencyEur: 'Euro',
    currencyBrl: 'Real',
    currencyGbp: 'Pound',
    currencyTry: 'Lira',
    currencyMxn: 'Peso',
    currencyArs: 'Peso',
    currencyIdr: 'Rupiah',
    currencyInr: 'Rupee',
    currencyKrw: 'Won',
    currencyJpy: 'Yen',
    currencyBtc: 'Bitcoin',
    noStablesFound: 'No stables found on this network',
    accountAvatarAlt: 'Account avatar',
    unknownNetwork: 'Unknown Network',
    accountSecurity: 'Account Security',
    storeLogo: 'Store logo',
    webBrowser: 'Web Browser',
  },
  common: {
    hideBalance: 'Hide balance',
    showBalance: 'Show balance',
    scrollDown: 'Scroll down',
    stablecoin: 'Stablecoin',
    share_receipt: 'Share Receipt',
    confirm: 'Confirm',
    cancel: 'Cancel',
    continue: 'Continue',
    back: 'Back',
    next: 'Next',
    save: 'Save',
    delete: 'Delete',
    edit: 'Edit',
    copy: 'Copy',
    copied: 'Copied!',
    close: 'Close',
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    warning: 'Warning',
    sent: 'Sent',
    received: 'Received',
    speedUp: 'Speed Up Transaction',
    speedUpSuccess: 'Transaction accelerated successfully!',
    speedUpFailed: 'Failed to accelerate transaction.',
    speedUpSubmitted: 'Speed-up submitted: {hash}... (Waiting for network)',
    txPendingTitle: 'Pending transaction',
    txPendingBody: 'Your transaction is taking longer to confirm. You can speed it up.',
    txPendingRelayerBody: 'Your transaction is taking longer to confirm. The relayer is speeding it up automatically.',
    txPendingAction: 'Speed up now',
    amount_sent: 'Sent',
    amount_received: 'Amount Received',
    from: 'From',
    to: 'To',
    from_chain: 'From Chain',
    to_chain: 'To Chain',
    transaction_id: 'Transaction ID',
    source_tx: 'Source TX',
    dest_tx: 'Destination TX',
    mode: 'Mode',
    invalidAmount: 'Invalid Amount',
    updateRequired: 'Update Available',
    securityEnforcement: 'VAULTRO SECURITY ENFORCEMENT',
    updateDescription: 'To continue using Vaultro safely, please update to the latest version.',
    updateButton: 'Update Now',
    offline: 'Offline - Check connection',
    offlineTitle: 'No internet connection',
    offlineDescription: 'Connect to the internet to continue using Vaultro securely.',
    retryConnection: 'Retry connection',
    checkingConnection: 'Checking connection...',
    backAgainToExit: 'Press back again to exit',
    viewOnExplorer: 'View on Explorer',
    wallet_account: 'Wallet',
    received_colon: 'Received:',
    destination: 'Destination',
    estimatedValue: 'Estimated value',
    rpcNotConfigured: 'RPC not configured',
    noAccountConnected: 'No account connected',
    addressCopied: 'Address copied to clipboard',
    done: 'Done',
    totalEstimated: 'Total Estimated',
    verified: 'Verified',
    network: 'Network',
    comingSoon: 'Coming Soon',
    serviceUnavailable: 'Service Temporarily Unavailable',
    totalBalance: 'TOTAL STABLECOIN BALANCE',
  },
  navigation: {
    home: 'Home',
    transfer: 'Transfer',
    receive: 'Receive',
    swap: 'Swap',
    bridge: 'Bridge',
    history: 'History',
    all: 'All',
    moreOptions: 'All Options',
    todos: 'All',
    settings: 'Settings',
    pay: 'Pay',
    store: 'STORE',
  },

  preview: {
    title: 'Transaction preview',
    reviewDescription: 'Review the details before signing. Nothing is sent until you confirm.',
    method: 'Method',
    destination: 'Destination',
    balanceChange: 'Balance change',
    networkFee: 'Network fee',
    serviceFee: 'Service fee',
    approvals: 'Approvals',
    noApprovals: 'No new approvals',
    methodTransfer: 'Transfer',
    methodSwap: 'Swap',
    methodBridge: 'Bridge',
    methodPay: 'Payment',
    methodJackpot: 'Jackpot',
    approvalTitle: 'Token approvals',
    approvalEmpty: 'No active allowances',
    revokeApproval: 'Revoke',
    approvalRevoked: 'Approval revoked',
    riskInfinite: 'Unlimited',
    riskLarge: 'Above safe cap',
    riskBounded: 'Limited',
    delegationTitle: 'Account delegation (EIP-7702)',
    delegationActive: 'This account is delegating to a smart account.',
    delegationPlain: 'No delegation — plain EOA.',
    delegationRemove: 'Remove authorization',
    delegationRemoved: 'Authorization removed',
    delegationWarning: 'Removing it disables session keys and any pending delegated flow.',
    simulationOk: 'Simulated',
    simulationPending: 'Simulating…',
    simulationUnavailable: 'Simulation unavailable',
  },

  wallet: {
    title: 'Vaultro Wallet',
    create: 'Create Wallet',
    createWallet: 'Create Wallet',
    import: 'Import Wallet',
    importWallet: 'Import Wallet',
    unlock: 'Unlock Wallet',
    unlockWallet: 'Unlock Wallet',
    lock: 'Lock Wallet',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    enterPassword: 'Enter your password',
    createPassword: 'Create a password',
    passwordMismatch: 'Passwords do not match',
    incorrectPassword: 'Incorrect password',
    confirm: 'Confirm',
    cancel: 'Cancel',
    next: 'Next',
    back: 'Back',
    finish: 'Finish',
    copied: 'Copied!',
    copy: 'Copy',
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    balance: 'Total Balance',
    assets: 'Assets',
    transactions: 'Transactions',
    nfts: 'NFTs',
    activity: 'Activity',
    noActivity: 'No recent activity',
    favorites: 'Favorites',
    viewExplorer: 'View on Explorer',
    addToken: 'Add Asset',
    manage: 'Manage Accounts',
    accountSelector: 'Account Selector',
    importMnemonic: 'Import',
    mnemonicLabel: 'Recovery Phrase',
    mnemonicPlaceholder: 'Enter your 12 words...',
    mnemonicDesc: 'Import an account using your 12-word recovery phrase.',
    passwordDesc: 'Use a strong password to protect your assets',
    passwordTooShort: 'Password must be at least 8 characters',
    enterPasswordPlaceholder: 'Enter your password',
    confirmPasswordPlaceholder: 'Confirm your password',
    failedToCreate: 'Failed to create wallet',
    connectHardware: 'Connect Hardware',
    connectHardwareDesc: 'Connect your Ledger or Trezor device safely',
  },

  mnemonic: {
    title: 'Secret Recovery Phrase',
    description: 'Write down this 12-word phrase and keep it safe.',
    warning: 'Never share your recovery phrase. Anyone with this phrase can access your funds.',
    confirmTitle: 'Confirm Your Phrase',
    confirmDescription: 'Select the words in the correct order.',
    placeholder: 'Enter your recovery phrase',
    invalidMnemonic: 'Invalid recovery phrase',
    confirmPrompt: 'Have you safely saved your recovery phrase?',
    loseAccessWarning: 'I understand that if I lose my recovery phrase, I will lose access to my wallet',
    writtenDownWarning: 'I have written down the recovery phrase in a safe place',
    neverShareWarning: 'I will never share my recovery phrase with anyone',
  },

  accounts: {
    title: 'Accounts',
    addAccount: 'Add Account',
    export: 'Export',
    importAccount: 'Import Account',
    accountName: 'Account Name',
    balance: 'Balance',
    address: 'Address',
    copyAddress: 'Copy Address',
    viewOnExplorer: 'View on Explorer',
    privateKey: 'Private Key',
    exportPrivateKey: 'Export Private Key',
    removeAccount: 'Remove Account',
    deriveNew: 'Derive New',
    importPrivateKey: 'Import Private Key',
    deriveDescription: 'Generate a new account from your Recovery Phrase.',
    addDescription: 'Add a new account or import an existing one.',
    editDescription: 'Change your account name and avatar.',
    enterPrivateKey: 'Enter your private key (with or without 0x prefix)',
    invalidPrivateKey: 'Invalid Private Key',
    pleaseEnterPrivateKey: 'Please enter a valid private key',
    accountAdded: 'Account Added',
    accountAlreadyExists: 'Account already exists',
    accountAlreadyExistsDescription: 'This private key already belongs to an account in this wallet. The existing account was selected.',
    deriveUnavailableDescription: 'Deriving new accounts requires a wallet created or imported with a 12-word recovery phrase.',
    accountImported: 'Account Imported',
    accountRemoved: 'Account Removed',
    cannotRemoveLast: 'Cannot Remove',
    lastAccountWarning: 'You must have at least one account',
    confirmRemove: 'Are you sure you want to remove this account?',
    notAvailableForNative: 'Not available for {symbol}',
    exportFailed: 'Export Failed',
    createAccount: 'Create Account',
    adding: 'Adding...',
    active: 'Active',
    imported: 'Imported',
    noAccounts: 'No accounts found',
    addYourFirst: 'Add Your First Account',
    neverShare: '⚠️ Never share your private key with anyone!',
    copyPrivateKey: 'Copy Private Key',
    editNameTitle: 'Edit Account Name',
    editNameDesc: 'Give this account a custom name to easily identify it.',
    profileSetupTitle: 'Set Up Your Account',
    profileSetupDescription: 'Choose the name and avatar that should appear across Vaultro before you enter your wallet.',
    profileSetupContinue: 'Continue to Home',

    cannotRemovePrimary: 'Cannot remove the primary account',
    nameLabel: 'Name',
    namePlaceholder: 'Account Name',
    save: 'Save',
    nameUpdated: 'Account updated successfully!',
    emojiColorLabel: 'Background Color',
    importMnemonic: 'Import 12 Words',
    mnemonicLabel: 'Recovery Phrase',
    mnemonicPlaceholder: 'Enter 12 words...',
    mnemonicDesc: 'Import an account using its 12-word recovery phrase.',
    manage: 'Manage Accounts',
    accountSelector: 'Account Selector',
    customImage: 'Custom Image',
    uploadImage: 'Upload Image',
    avatar: 'Select Avatar',
    emojiLabel: 'Emoji Avatar',
    emojiPlaceholder: 'Type an emoji',
    useEmoji: 'Use Emoji',
    mnemonicTab: 'Words',
    pkShort: 'Priv Key',
    switchedTo: 'Switched to {address}',
    principal: 'Principal',
    derived: 'Derived',
    connectDevice: 'Connect Device',
    connecting: 'Connecting...',
    connectingTo: 'Connecting to',
    verifyOnDevice: 'Please verify the connection on your hardware device.',
    linkAccount: 'Link Account',
    hardwareWallet: 'Hardware Wallet',
  },

  recovery: {
    active: 'Active',
    notActive: 'Inactive',
    title: 'Recovery',
    setupDisabled: 'Recovery setup temporarily disabled',
    setup: {
      title: 'Activate Recovery',
      description:
        'Configure trusted guardians to help recover your account if you lose access. Guardians cannot move your funds, and you can cancel recovery at any time after the 24-hour safety delay.',
      addressPlaceholder: 'Guardian #{number} address',
      addRecovery: 'Add Guardian',
      threshold: 'Required Approvals',
      of: 'of',
      recommended: 'recommended',
      thresholdDescription: 'Number of guardian approvals required to recover your account',
      activate: 'Activate Protection',
      setupSummary: 'Setup Summary',
      paymentAsset: 'Payment Asset',
      serviceFee: 'Service (Vaultro)',
      totalToPay: 'Total to Pay',
      agreeText: 'I agree to pay {amount} {symbol} to activate Recovery.',
      insufficientBalance: 'Insufficient balance. Please top up your wallet.',
      activateProtection: 'Activate Protection',
      settingUp: 'Setting up...',
      configureMinRecovery: 'Configure at least 1 Guardian',
      updateProtection: 'Update Protection',
    },
    approval: {
      checkStatus: 'Check Recovery Status',
      enterAddress: 'Enter the account address you want to approve recovery for.',
      inputPlaceholder: '0x... or recovery link',
      verifyButton: 'Verify Request',
      networkPrefix: 'NETWORK',
      approved: 'Approved',
      alreadyApproved: 'Already Approved',
      approveButton: 'Approve Recovery',
      title: 'Approve Recovery',
      invalidRequest: 'Invalid or expired recovery request.',
      requestInfo: 'Recovery Request Details',
      recoveringAccount: 'Account to Recover',
      authorizedRecipient: 'Authorized Recipient',
      warningDesc:
        'Approving this request will allow the authorized recipient to regain control of the account after the 24-hour safety delay.',
      securityCheck: 'Security Check',
      confirmButton: 'Approve Recovery',
      successTitle: 'Approval Submitted',
      successDesc: 'Your approval was sent securely!',
      description: 'Approve a pending recovery',
    },
    status: {
      protected: '🛡️ Account Protected',
      notProtected: 'No Protection',
      active: 'Active',
      notActive: 'Not Active',
    },
    list: {
      title: 'Your Guardians',
    },
    management: {
      title: 'Recovery Management',
      description: 'Edit your guardians or change the approval threshold. This requires resetting the current protection.',
      active: 'Protection Active',
      active_subtitle: 'Protection is active, but you can update it at any time.',
      recoveryInProgress: 'Recovery In Progress',
      recoveryInProgressSubtitle: 'To change Recovery settings, you must first cancel the ongoing recovery.',
      save: 'Save Changes',
      securityNoteTitle: 'Immutable Security?:',
      securityNoteDesc:
        'To increase protection, set up additional guardians on other networks. This ensures extra redundancy.',
    },
    add: {
      placeholder: 'Enter guardian address',
      button: 'Add Guardian',
      confirm: 'Confirm',
    },
    threshold: {
      change: 'Change Required Approvals',
    },
    errors: {
      noValidRecoverys: 'Please add at least one valid guardian address',
      duplicateRecoverys: 'Cannot add duplicate guardian addresses',
      cannotAddSelf: 'You cannot add yourself as a guardian',
      thresholdTooHigh: 'Threshold cannot be higher than the number of guardians',
      noAddr: 'Please enter a valid account address',
      noProtection: 'Account Not Protected',
      accountNotProtectedDesc: 'This account does not have guardian protection configured.',
      requestNotFound: 'Recovery request not found for this account.',
      notAuthorizedDesc:
        'Your current wallet is not in the guardians list for this account. You cannot approve this recovery.',
      missingLostAccount: 'Missing lost account address',
      initiationFailed: 'Recovery initiation failed',
      executionFailed: 'Unable to Continue',
      noSeedFound: 'No valid sealed seed found in Contract or Config',
      noSessionFound: 'Recovery session expired or not found. Start the recovery again.',
    },
    manual: {
      title: 'Recovery Internal Approval',
      description: 'Provide an account address and network to look up pending recovery requests.',
      account: 'Recovering Account',
      network: 'Network',
      lookup: 'Security Check',
      lookupOther: 'Consult Other Account',
    },
    recovery: {
      title: 'Account Recovery',
      description: 'Use your guardians to recover access to your account',
      enterAccount: 'Enter Account Address',
      accountPlaceholder: '0x...',
      checkStatus: 'Check Recovery Status',
      pending: 'Recovery Pending',
      executable: 'Ready to Continue',
      execute: 'Continue to Unlock',
      findAccount: 'Find Your Account',
      findAccountDesc: 'Enter the address of the account you want to recover.',
      lostAddressLabel: 'Lost Account Address',
      findRecoverysButton: 'Find Guardians',
      protectionFound: 'Recovery Protection Found!',
      protectionFoundDesc: 'This account has configured guardians to help recover it.',
      requestApprovals: 'Request Approvals',
      linkCopied: 'Link Copied!',
      sendToRecovery: 'Send this to your guardians.',
      approvalStatus: 'Approval Status',
      requiredApprovals: 'required',
      waitingForSignatures: 'Waiting for signatures from your guardians...',
      waitingForApprovals: 'Waiting for approvals...',
      continueToRecovery: 'Continue to Recovery',
      initiateRecoveryDesc: 'Click below to initiate the recovery process.',
      startRecovery: 'Start Recovery',
      initiateDelay: 'Initiate Security Delay',
      initiateDelayDesc:
        'Once initiated, you must wait 24 hours before the recovery is executed. This is a safety measure.',
      safetyNote:
        'Entering the security delay period. Once initiated, you can still cancel it from your original wallet if it was unauthorized.',
      payFeesWithTokens: 'Pay fees with your tokens (Relayer)',
      processing: 'Processing...',
      initiate24hButton: 'Initiate 24h Delay',
      cancelledToast: 'Recovery cancelled',
      newOwner: 'New Owner',
      approvals: 'Approvals',
      cancelButton: 'Cancel Recovery',
      success: 'Recovery Successful!',
      walletRestored: 'Your wallet has been restored successfully.',
      bypassTimeout: '[ BYPASS SECURITY_TIMEOUT ]',
      totalDue: 'Total Due',
      unauthorizedWarning:
        'A recovery request was initiated for this account. If you do not recognize this action, cancel it immediately for your safety.',
      securityDelayActive: 'Security Delay Active',
      paymentTitle: 'Unlock Account',
      paymentSubtitle: 'Your recovery is approved and ready',
      unlockAccount: 'UNLOCK ACCOUNT',
      readyToUnlock: 'ACCOUNT READY TO UNLOCK',
      freeUnlockDesc: 'Your account is ready to be restored. This final step is free.',
      unlockNow: 'Unlock Account Now',
      finalizingTitle: 'Finalizing...',
      finalizingDesc: 'Attempting on-chain reveal to clear recovery state...',
      fallbackTitle: 'Fallback',
      fallbackDesc: 'Reveal did not finalize yet. Trying cancel as fallback...',
      partialTitle: 'Recovery Partially Finalized',
      partialDesc: 'Seed restored, but on-chain status was not cleared yet. Retry finalization in a few minutes.',
      pendingTitle: 'Pending Confirmation',
      pendingDesc: 'Cleanup transaction was sent, waiting for network confirmation.',
      payAndRestore: 'Unlock Account',
      insufficientBalanceTitle: 'Insufficient Funds',
      insufficientBalanceDesc: 'Your current account needs funds for gas.',
      cancelledSuccessDesc: 'Recovery has been cancelled and access secured successfully.',
      securityWindow: 'SECURITY WINDOW',
      copyLink: 'Copy Recovery Link',
      recoveryInitiated: 'Recovery Initiated!',
      recoveryInitiatedDesc: 'Share the link with your guardians to approve.',
      failedToStart: 'Failed to start recovery',
      recoveryExecuted: 'Account Ready',
      recoveryExecutedDesc: 'The recovery request is active and verified. You can now unlock the account for free.',
      executionFailed: 'Unable to Continue',
      accessRestored: 'Access Restored',
      accessRestoredDesc: 'Account recovered successfully.',
      // Cancel Page
      cancelTitle: 'Cancel Recovery',
      cancelWarningTitle: 'Warning',
      cancelWarningDesc:
        'Cancelling recovery will stop the process immediately. If you have lost access to your keys, DO NOT cancel this unless you have regained access.',
      paymentMethod: 'Payment Method',
      confirmCancel: 'Confirm Cancellation',
      cancelling: 'Cancelling...',
      feeEstimate: 'Estimated Fee',
      approvalsLabel: 'APPROVALS',
      totalFound: 'TOTAL VALUE FOUND',
      totalToDeduct: 'Total to Deduct',
      accessDenied: {
        title: 'ACCESS DENIED',
        subtitle: 'Recovery In Progress',
        desc: 'A recovery process has been initiated on another device.',
        protocolTitle: 'Security Protocol:',
        itemLocked: 'View/Control is locked to the initiating device ({address})',
        itemCancel: "If this wasn't you, access your main wallet to CANCEL immediately.",
        backButton: 'Back to Safety',
        deviceBinding: 'Device Binding',
        notFound: 'NOT FOUND',
        recognized: 'RECOGNIZED',
        importBackup: 'Import Session Backup',
        restoredTitle: 'Session Restored!',
        restoredDesc: 'Access successfully authorized via file.',
        errorTitle: 'File Error',
        errorDesc: 'Could not read the session key file.',
      },
    },
    socialRecovery: {
      title: 'Guardians',
      description:
        'Add trusted guardians to secure your account. If you lose access, they can help you recover it without needing your recovery phrase.',
    },
    guardianKits: {
      title: 'Relayer-assisted recovery',
      description:
        'Your guardians only approve. The relayer returns the derived key after quorum and 24h, and decryption happens locally. No ZIP, password or share needed.',
      warning:
        'You do not need to generate or store any files. After activation, your guardians only need to approve the recovery request.',
      generateKits: 'Activate protection',
      generatedTitle: 'Protection activated',
      generatedDesc:
        'Recovery is active for {count} guardian(s). They only need to approve when you need to recover.',
      pendingActivation: 'Pending activation',
      readyTitle: 'Recovery ready',
      readyDesc:
        'Tell your {count} guardians: they only need to approve the request. No files are required.',
      downloadAll: 'Download All Guardian Kits (.zip)',
      collectDesc:
        'The relayer verifies the {threshold} guardian approvals and the 24h delay. Your key is decrypted locally — no files to import.',
      importFiles: 'Import Guardian Kit Files',
      pastePlaceholder: 'Paste a guardian kit JSON (or an array of kits) here...',
      addPasted: 'Add Pasted Kit',
      loaded: 'Guardian Shares',
      required: 'Import at least the required number of guardian kits.',
      wrongAccount: 'This guardian kit belongs to a different account.',
      wrongNetwork: 'This guardian kit belongs to a different network.',
      conflictingShare: 'Two kits contain different shares for the same guardian index.',
      mismatchedKits: 'Guardian kits come from different recovery configurations.',
      invalidKit: 'Invalid guardian kit file.',
      fileTooLarge: 'Guardian kit file is too large.',
    },
    securityNote: {
      title: 'Important Security Notice',
      titleActive: 'Protection Status',
      description:
        'Choose guardians you know personally and can contact easily. They only need a crypto wallet to approve your recovery request. They cannot access your private keys or move your funds.',
      descriptionActive: 'Protection is active, but you can update it at any time.',
    },
  },

  networks: {
    title: 'Networks',
    ethereum: 'Ethereum',
    bsc: 'BNB Chain',
    polygon: 'Polygon',
    arbitrum: 'Arbitrum One',
    optimism: 'Optimism',
    base: 'Base',
    avalanche: 'Avalanche',
    addNetwork: 'Add Network',
    editNetwork: 'Edit Network',
    removeNetwork: 'Remove Network',
    networkName: 'Network Name',
    rpcUrl: 'RPC URL',
    chainId: 'Chain ID',
    symbol: 'Symbol',
    blockExplorer: 'Block Explorer',
    showTestnets: 'Show Test Networks',
    networkSwitched: 'Network switched successfully',
    fillAllFields: 'Please fill all fields',
    networkUpdated: 'Network updated successfully',
    networkExists: 'Network already exists',
    networkAdded: 'Network added successfully',
    networkRemoved: 'Network removed successfully',
    modifyConfig: 'Modify network configuration',
    addCustomRpc: 'Add a custom RPC network',
  },

  transactions: {
    title: 'Transactions',
    transfer: 'Transfer',
    receive: 'Receive',
    swap: 'Swap',
    bridge: 'Bridge',
    recovery: 'Recovery',
    approve: 'Approve',
    contract: 'Contract',
    history: 'History',
    pending: 'Pending',
    confirmed: 'Confirmed',
    failed: 'Failed',
    recipient: 'Recipient',
    amount: 'Amount',
    gas: 'Gas',
    total: 'Total',
    max: 'MAX',
    customGas: 'Custom Gas',
    transactionFee: 'Transaction Fee',
    estimatedTime: 'Estimated Time',
    gaslessFee: 'Execution (Vaultro)',
    insufficientBalance: 'Insufficient {symbol} Balance',
    insufficientGas: 'Insufficient {symbol} for gas',
    signing: 'Signing...',
    submitting: 'Submitting...',
    confirmingData: 'Waiting for the network to validate your transaction.',
    failedTryAgain: 'This operation could not be completed. Please try again.',
  },
  scanner: {
    title: 'Scan Recipient QR',
    instruction: 'Position the QR code within the frame to scan automatically',
    notSupported: 'Browser not supported',
    notSupportedDesc: 'Native QR scanning is not supported in this browser.',
    cameraError: 'Camera Error',
    cameraErrorDesc: 'Could not access camera. Please check permissions.',
  },
  home: {
    title: 'Home',
    tokens: 'Assets',
    activity: 'Activity',
    bridge: 'Bridge',
    addToken: 'Add Asset',
    balance: 'Balance',
  },

  activity: {
    empty: 'No transactions yet',
    emptySub: 'Your transaction history will appear here',
    justNow: 'Just now',
    ago: 'ago',
    sent: 'Sent',
    received: 'Received',
    contract: 'Contract',
    unknown: 'Unknown',
  },

  swap: {
    title: 'Swap',
    from: 'From',
    to: 'To',
    selectToken: 'Select Token',
    enterAmount: 'Enter Amount',
    insufficientBalance: 'Insufficient Balance',
    minReceived: 'Minimum Received',
    estimatedReceived: 'Estimated Received',

    priceImpact: 'Price Impact',
    slippage: 'Slippage Tolerance',
    fee: 'Service (Liquidity)',
    route: 'Route',
    balance: 'Balance',
    estTime: 'Est. Time',
    router: 'Router',
    vaultroFee: 'Service (Vaultro)',
    gaslessFee: 'Execution (Vaultro)',
    gasCost: 'Gas Cost',
    free: 'FREE',
    totalFees: 'Total Fees',
    gaslessMode: 'Gasless Mode',
    required: 'Required',
    noGasNeeded: 'No {symbol} needed for gas',
    normalMode: '{symbol} needed for gas',
    approving: 'Approving Token...',
    executing: 'Executing Swap...',
    confirmed: 'Swap Confirmed!',
    processing: 'Processing...',
    gettingQuote: 'Getting quote...',
    swapBtn: 'Swap',
    details: 'Swap Details',
    approveNeededForGasless: 'Gas needed 1 time to enable Gasless (Approval)',
    approveBtn: 'Approve',
    unavailable: '(Unavailable)',
    notAvailableForNative: 'Not available for Native Token',
    serviceDisabled: 'Swap service is temporarily disabled',
    includedGasFee: 'Execution (Vaultro)',
    includedVaultroFee: 'Service (Vaultro)',
    slippageTitle: 'Slippage Tolerance',
    slippageDesc: 'Your transaction will revert if the price changes unfavorably by more than this percentage.',
    slippageCustom: 'Custom',
    slippageHighWarning: 'High slippage may result in unfavorable rates',
    refreshIn: 'Refresh in {seconds}s',
  },

  transfer: {
    transfer: 'Transfer',
    gaslessMode: 'Gasless Mode',
    required: 'Required',
    noGasNeeded: 'No {symbol} needed for gas',
    normalMode: '{symbol} needed for gas',
    transactionSummary: 'Transaction Summary',
    networkFee: 'Network (Maximum)',
    vaultroFee: 'Execution (Vaultro)',
    vaultroGasless: 'Execution (Vaultro)',
    vaultroFeeGasless: 'Execution (Vaultro)',
    recipientReceives: 'Recipient Receives',
    transactionSpeed: 'Transaction Speed',
    slow: 'Slow',
    standard: 'Standard',
    fast: 'Fast',
    insufficientGasGasless: 'Insufficient gas. Switching to Gasless recommended.',
    review: 'Review Transaction',
    approving: 'Approving...',
    transferring: 'Transferring...',
    enterRecipientFirst: 'Enter Recipient',
    enterValidRecipientMax: 'Please enter a valid recipient address before using MAX',
    recipient: 'Recipient',
    recipientPlaceholder: '0x... or paste address',
    phishingTitle: 'Suspicious recipient',
    phishingLinkTitle: 'Suspicious link',
    phishingInvalidUrl: 'The link could not be verified',
    phishingHttp: 'Insecure HTTP link',
    phishingHomograph: 'Domain uses look-alike characters',
    phishingIp: 'Bare IP address instead of a domain',
    phishingTyposquat: 'Domain resembles a trusted Vaultro domain',
    phishingInvalidAddress: 'Invalid address format',
    phishingSimilarContact: 'Resembles a saved contact but is different',
    contacts: 'Contacts',
    contactsDescription: 'Saved contacts stay local on this device.',
    contactsEmpty: 'No contacts saved yet',
    saveContact: 'Save contact',
    contactName: 'Contact name',
    contactSaved: 'Contact saved',
    useContact: 'Use',
    removeContact: 'Remove contact',
    amount: 'Amount',
    max: 'MAX',
    mode: 'Mode',
    gasless: 'Gasless',
    normal: 'Normal',
    security: 'Security',
    protected: 'Protected',
    calculatingFee: 'Calculating Fee...',
    calculating: 'Calculating...',
    totalFee: 'Total Fee',
    viewDetails: 'View details',
    hideDetails: 'Hide details',
    noNativeTokenNeeded: 'No native token needed',
    gaslessFeeBreakdown: 'Execution (Vaultro)',
    serviceFee: 'Service (Vaultro)',
    vaultroGas: 'Execution (Vaultro)',
    breakdown: 'Breakdown',
  },

  bridge: {
    bridgeFee: 'Service (Liquidity)',
    vaultroFee: 'Service (Vaultro)',
    gaslessServiceFee: 'Execution (Vaultro)',
    findingRoute: 'Finding best route...',
    started: 'Bridge Started! 🚀',
    pleaseSign: 'Please Sign...',
    collectingFee: 'Collecting Fee...',
    bridging: 'Bridging Assets...',
    insufficientGas: 'Insufficient gas on source chain',
    feesIncluded: '-- FEES ALREADY INCLUDED IN MIN RECEIVED --',
    includedVaultroFee: 'Service (Vaultro)',
    includedGasFee: 'Execution (Vaultro)',
    enterAmount: 'Enter Amount',
    confirming: 'Confirming...',
    selectChain: 'Select Chain',
    serviceDisabled: 'Bridge service is temporarily disabled',
  },

  receive: {
    title: 'Receive {symbol}',
    scanInstruction: 'Scan this QR code or share your address to receive assets on {network}',
    yourAddress: 'Your Address',
    copy: 'Copy',
    copied: 'Copied!',
    share: 'Share',
    shareTitle: 'Wallet Address',
    shareText: '{symbol} address: {address}',
    onlyTransferWarning:
      'Only send tokens from the {network} network to this address. Sending assets from other networks may result in permanent loss.',
    addressCopied: 'Address copied to clipboard',
    copyFailed: 'Failed to copy address',
    qrCodeError: 'QR code error',
    qrCodeFailed: 'Failed to generate QR code',
  },
  unlock: {
    passwordPlaceholder: 'Enter your password',
    button: 'Unlock',
    unlocking: 'Unlocking...',
    errorEmpty: 'Please enter your password',
    errorIncorrect: 'Incorrect password. Please try again.',
    biometricFailed: 'Biometric authentication failed. Enter your password.',
    forgotPassword: 'Forgot password?',
    needHelp: 'Need help? Contact ',
    support: 'SUPPORT@VAULTRO.COM.BR',
  },
  loading: {
    message: 'Loading...',
    brand: 'Vaultro Wallet',
    initializing: 'Initializing secure session...',
    processing: 'Sending to Network...',
    signing: 'Authenticating...',
    bundling: 'Bundling Operations...',
    confirming: 'Confirming on Blockchain...',
    signingData: 'Generating secure cryptographic signature.',
    bundlingData: 'Combining authorization and transaction into a single atomic action.',
    confirmingData: 'Waiting for the network to validate your transaction.',
    processingData: 'Your secure transaction is being broadcasted to the network...',
  },
  tokenDetail: {
    title: 'Token Details',
    priceChart: 'Price Chart',
    yourBalance: 'Your Balance',
    marketDetails: 'Market Details',
    yourActivity: 'Your Activity',
    network: 'Network',
    contract: 'Contract',
    decimals: 'Decimals',
    standard: 'Standard',
    marketCap: 'Market Cap',
    volume24h: '24h Volume',
    priceChange24h: '24h Change',
    high24h: '24h High',
    low24h: '24h Low',
    circulatingSupply: 'Circulating Supply',
    totalSupply: 'Total Supply',
    ath: 'ATH',
    atl: 'ATL',
    buy: 'Buy',
    swap: 'Swap',
    transfer: 'transfer',
    receive: 'Receive',
    priceUnavailable: 'Price unavailable',
    chartUnavailable: 'Chart data unavailable',
    chartLoadFailed: 'Unable to load chart data',
    nativeToken: 'Native Token',
    hours24: '24H',
    range1d: '1D',
    range7d: '7D',
    range30d: '30D',
    range1y: '1Y',
    hideToken: 'Remove from Favorites',
  },

  errors: {
    userRejected: 'User Rejected',
    unauthorized: 'Unauthorized',
    unsupportedMethod: 'Unsupported Method',
    invalidInput: 'Invalid Input',
    transactionFailed: 'Transaction Failed',
    networkError: 'Network Error',
    insufficientGas: 'Insufficient Gas',
    unknownError: 'Unknown Error',
    walletLocked: 'Wallet Locked',
    gaslessNotSupportedForNative: 'Gasless Not Supported for Native',
    gaslessUnavailable: 'Gasless Temporarily Unavailable',
    insufficientBalanceSymbol: 'Insufficient Balance',
    insufficientNativeForGas: 'Insufficient Native for Gas',
    reduceAmount: 'Reduce Amount',
    failedToGetQuote: 'Failed to get quote',
    insufficientFundsDesc: 'Insufficient funds for this transaction',
    noRouteFound: 'No route found for this pair',
    bridgeFailed: 'Bridge transaction failed',
    gaslessFeeTokenBlocked:
      'This token is blocked for Gasless due to low liquidity. Try Normal mode or another token.',
    gaslessFeeTokenNoLiquidity:
      'This token has no reliable route/liquidity for Gasless right now. Try Normal mode or another token.',
    gaslessRouteUnavailableAfterFees:
      'The Gasless route became unavailable after fees were applied for this amount. Try a larger amount or use Normal mode.',
    hardwareGaslessOneTimeApprove:
      'For hardware wallets, a non-permit token requires one on-chain approve. Disable Gasless, approve once, and try again.',
    recoverySetupNotSupportedForHardware:
      'Recovery setup is not supported for hardware accounts. Use a local or imported EOA account to configure recovery.',
  },

  errorCodes: {
    FEE_TOKEN_LIQUIDITY_UNAVAILABLE:
      "We couldn't use this token to pay the fee on this network. Try another token or switch to Normal mode.",
    FEE_TOKEN_COOLDOWN_ACTIVE:
      'This token is temporarily unavailable for fee payments. Try again in a moment or use another token.',
    FEE_TOKEN_BLOCKED:
      "This token can't be used to pay the fee right now. Try another token or switch to Normal mode.",
    FEE_TOKEN_PENDING_LIMIT: 'Too many payments are still in progress. Wait a moment and try again.',
    HARDWARE_ONE_TIME_APPROVE_REQUIRED:
      'For hardware wallets, this token needs one approval before first use. Turn off Gasless mode, approve it once, then try again.',
    EIP7702_AUTHORIZATION_REQUIRED:
      'This wallet or network cannot authorize the first gasless transaction. Use a wallet and network that support EIP-7702.',
    UNSUPPORTED_SETTLEMENT_TOKEN:
      'This token is not enabled for Vaultro settlement. Use an exact-transfer token approved for this network.',
    CHAIN_NOT_SUPPORTED: "This network isn't supported for this action. Switch to a supported network and try again.",
    INVALID_INTENT: "We couldn't process this request. Check the details and try again.",
    INVALID_INTENT_SELECTOR: "This action isn't available for the selected asset. Check your selection and try again.",
    INVALID_INTENT_TARGET: "The destination for this transaction isn't valid. Check it and try again.",
    INTENT_EXPIRED: 'This request has expired. Start it again to continue.',
    INTENT_REORGED: 'The network changed while processing your request. Please try again.',
    RATE_LIMITED: 'Too many attempts. Wait a moment and try again.',
    IDEMPOTENCY_CONFLICT: 'This request was already submitted. Wait for it to finish before trying again.',
    SIGNATURE_INVALID: "We couldn't verify your signature. Please sign again and try once more.",
    RECOVERY_NOT_READY: "Recovery isn't ready yet. Wait for the required approvals and try again.",
    RECOVERY_EXPIRED: 'The recovery window has ended. Start a new recovery to continue.',
    NOTIFICATION_DISABLED: 'Notifications are turned off. Enable them in Settings to receive updates.',
    SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Try again in a moment.',
    INTERNAL_ERROR: 'Something went wrong. Please try again.',
    UNKNOWN: "We couldn't complete this. Please try again.",
  },

  success: {
    transaction_completed: 'Transaction Completed!',
    transfer_completed: 'Transfer Completed!',
    swap_completed: 'Swap Completed!',
    bridge_completed: 'Bridge Completed!',
    tx_recorded: 'Your transaction was successfully recorded!',
  },

  history: {
    title: 'History',
    searchPlaceholder: 'Search...',
    noTransactions: 'No Transactions',
    from: 'From',
    to: 'To',
    all: 'All',
    transfer: 'Transfer',
    receive: 'Receive',
    pay: 'Payment',
    store: 'Sale',
    swap: 'Swap',
    bridge: 'Bridge',
    jackpot: 'Jackpot',
    jackpotTicketPurchased: 'Ticket purchased',
    approve: 'Approve',
    revoke: 'Revoke',
    contract: 'Contract',
    unknown: 'Unknown',
    other: 'Other',
    invest: 'Investment',
    justNow: 'Just Now',
    ago: 'Ago',
    minutesShort: 'm',
    hoursShort: 'h',
    refresh: 'Refresh',
    syncComplete: 'History synced',
    syncFailed: 'Failed to sync history',
    recovery: 'Recovery',
    confirmed: 'Confirmed',
    pending: 'Pending',
    confirming: 'Confirming',
    failed: 'Failed',
    paid: 'Paid',
    cancelled: 'Cancelled',
    expired: 'Expired',
    loadMore: 'Load More',
    loadingMore: 'Loading...',
  },

  settings: {
    title: 'Settings',
    general: 'General',
    security: 'Security',
    networks: 'Networks',
    about: 'About',
    language: 'Language',
    currency: 'Currency',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    auto: 'Auto',
    changePassword: 'Change Password',
    exportVault: 'Export Wallet',
    resetWallet: 'Delete Wallet',
    lockOnClose: 'Auto-Lock',
    lockOnCloseDesc: 'Keep Vaultro protected when the app is closed, minimized, or moved to the background.',
    lockOnCloseActive: 'Auto-Lock Enabled',
    autoLockDelay: 'When to lock',
    autoLockDelayDesc: 'Choose whether Vaultro locks immediately or after a short delay while the app is out of focus.',
    autoLockImmediate: 'Immediately',
    autoLock1Minute: '1 minute',
    autoLock5Minutes: '5 minutes',
    autoLock10Minutes: '10 minutes',
    autoLock15Minutes: '15 minutes',
    biometricRecovery: 'Biometric Recovery',
    biometricRecoveryDesc: 'Allow password reset using device biometrics',
    biometricSetup: 'Set up biometrics',
    biometricSetupDesc: 'Enter your wallet password to register Windows Hello (or your device authenticator) for unlock.',
    biometricSetupAction: 'Enable',
    biometricSetupSuccess: 'Biometrics enabled',
    biometricSetupSuccessDesc: 'You can now unlock with your fingerprint or face.',
    biometricSetupFailed: 'Could not enable biometrics',
    biometricPasswordIncorrect: 'Incorrect password. Try again.',
    showTestnets: 'Show Testnets',
    showTestnetsDesc: 'Show test networks in the network list',
    addCustomNetwork: 'Add Custom Network',
    activeNetworks: 'Active Networks',
    revealTitle: 'Export Wallet',
    revealWarning: 'Export Warning',
    revealSelect: 'Select export type',
    seedPhrase: 'Recovery Phrase',
    seedDesc: 'Displays your secret recovery phrase',
    importedAccountNoSeed: 'Imported Account - No Recovery Phrase',
    privateKey: 'Private Key',
    privKeyDesc: 'Displays the private key of the selected account',
    yourSeed: 'Your Recovery Phrase',
    yourPrivKey: 'Your Priv Key',
    seedWarning: 'Never share your recovery phrase. Anyone who has it controls your funds.',
    privKeyWarning: 'Never share your private key. Anyone who has it controls your funds.',
    copyClipboard: 'Copy Clipboard',
    securityAlertTitle: 'Security Alert',
    securityAlertDescription: 'This is a sensitive action. Make sure you are in a safe environment.',
    reveal: 'Export Wallet',
    revealing: 'Exporting Wallet',
    // Change Password Dialog
    changePasswordTitle: 'Change Password',
    changePasswordDesc: 'Enter your current password and create a new one.',
    currentPassword: 'Current Password',
    newPassword: 'New Password',
    confirmNewPassword: 'Confirm New Password',
    currentPasswordPlaceholder: 'Enter your current password',
    newPasswordPlaceholder: 'Enter your new password',
    confirmNewPasswordPlaceholder: 'Confirm your new password',
    passwordChanged: 'Password Changed',
    passwordChangedDesc: 'Your password was updated successfully.',
    passwordChangeFailed: 'Password Change Failed',
    // Reset Wallet Dialog
    resetWarningTitle: 'Delete Wallet',
    resetWarningBackup: 'This will remove this wallet from this device. Make sure you have your backup.',
    resetWarningUndone: 'This action cannot be undone.',
    resetConfirmType: 'Type DELETE to confirm',
    resetPlaceholder: 'DELETE',
    resetCancel: 'Cancel',
    resetConfirm: 'Delete Wallet',
    resetCancelled: 'Delete Cancelled',
    resetCancelledDesc: 'Wallet deletion was cancelled.',
    resetDesc: 'Remove all accounts from this device and delete the wallet.',
    walletReset: 'Wallet Deleted',
    walletResetDesc: 'Wallet was successfully removed from this device.',
    resetFailed: 'Delete Failed',
    dangerZone: 'Danger Zone',
    notifications: 'Notifications',
    notificationsDesc: 'Receive Vaultro alerts directly on this device.',
    notificationsPermission: 'Permission',
    notificationsStatusGranted: 'Permission granted',
    notificationsStatusDenied: 'Permission denied',
    notificationsStatusUnsupported: 'Not supported on this device',
    notificationsStatusPrompt: 'Permission required',
    notificationsPermissionNeeded: 'Notification permission required',
    notificationsPermissionDenied: 'Allow notifications in your device settings to receive Vaultro alerts.',
    notificationsPermissionPrompt: 'Grant permission to activate Vaultro notifications on this device.',
    notificationsDevice: 'This device',
    notificationsEnabled: 'Notifications enabled',
    notificationsEnabledDesc: 'Vaultro will send alerts directly to this device.',
    notificationSetupTitle: 'Turn On Notifications',
    notificationSetupDescription: 'Enable notifications to keep up with wallet activity, jackpot events, merchant payments, security alerts, and official Vaultro updates.',
    notificationSetupEnable: 'Enable Notifications',
    notificationSetupSkip: 'Not Now',
    notificationSetupContinue: 'Continue to Home',
    notificationSetupWalletTitle: 'Wallet & Security',
    notificationSetupWalletDesc: 'Receive alerts for account activity, recovery actions, transfers, swaps, bridges, and security events.',
    notificationSetupJackpotTitle: 'Jackpot & Payments',
    notificationSetupJackpotDesc: 'Stay updated on jackpot draws, merchant sales, invoice status, and payment confirmations in real time.',
    notificationSetupOfficialTitle: 'Official Updates',
    notificationSetupOfficialDesc: 'Receive important notices from the Vaultro team about product changes, maintenance, and critical announcements.',
    notificationsDisabled: 'Notifications disabled',
    notificationsDisabledDesc: 'Vaultro will stop sending alerts to this device.',
    notificationsLiveDesc: 'This device is ready to receive wallet, store, recovery and security alerts.',
    notificationsUnsupportedDesc: 'This environment does not support native Vaultro notifications yet.',
    notificationsPermissionHelp: 'Enable permission to receive alerts for transactions, store sales and security events.',
    notificationsTransfers: 'Transfers and payments',
    notificationsSwaps: 'Swap',
    notificationsBridges: 'Bridge',
    notificationsRecovery: 'Recovery',
    notificationsJackpot: 'Jackpot',
    notificationsStoreSales: 'Store sales',
    notificationsInvoiceStatus: 'Invoice status',
    notificationsSecurity: 'Security alerts',
    notificationsSendTest: 'Send test notification',
    notificationsTestSent: 'Test notification sent',
    notificationsTestSentDesc: 'Vaultro sent a test alert to this device.',
    notificationsUpdateFailed: 'Failed to update notifications',
    notificationsConnectedDevices: 'Connected devices',
    notificationsConnectedDevicesDesc: 'Review where this wallet is receiving alerts and disconnect old devices manually.',
    notificationsDevicesEmpty: 'No connected devices found for this wallet.',
    notificationsThisDevice: 'This device',
    notificationsPushChannel: 'Push',
    notificationsLocalChannel: 'Local',
    notificationsDeviceActive: 'Active',
    notificationsDeviceInactive: 'Inactive',
    notificationsLastSeen: 'Last seen',
    notificationsConnectedOn: 'Connected on',
    notificationsDisconnectDevice: 'Disconnect device',
    notificationsDisconnectOthers: 'Disconnect others',
    notificationsDisconnectDeviceDesc: 'This device will stop receiving Vaultro notifications immediately.',
    notificationsDisconnectOthersDesc: 'All other active devices linked to this wallet will stop receiving Vaultro notifications immediately.',
    notificationsDisconnectConfirm: 'Disconnect now',
    notificationsDeviceDisconnected: 'Device disconnected',
    notificationsOtherDevicesDisconnected: 'Other devices disconnected',
    notificationsDisconnectFailed: 'Failed to disconnect notification device',
    notificationsDevicesLoadFailed: 'Failed to load connected devices',
    helpSupport: 'Help & Support',
    helpSupportDesc: 'Access guides, talk to support and review Vaultro legal information.',
    helpCenter: 'Help Center',
    contactSupport: 'Contact Support',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    appVersion: 'App Version',
    performanceMode: 'Performance Mode',
    performanceModeDesc: 'Choose how much motion and visual processing Vaultro should use on this device.',
    performanceAuto: 'Auto',
    performanceFull: 'Full',
    performanceLite: 'Lite',
    performanceUltraLite: 'Super Light',
    performanceAutoDesc: 'Vaultro detects the best profile for this device automatically.',
    performanceFullDesc: 'Keeps the richest visuals, motion and live effects enabled.',
    performanceLiteDesc: 'Reduces heavy effects while keeping the main visual identity intact.',
    performanceUltraLiteDesc: 'Uses the lightest visuals and the least background work possible.',
    performanceDetected: 'Detected Profile',
    performanceActive: 'Active Profile',
    premium: 'Premium',
    saveChanges: 'Save Changes',
    bloqueio: 'Lock',
    recovery: 'Recovery',
  },
  notificationsCenter: {
    unreadCount: 'unread',
    allCaughtUp: 'Everything is up to date',
    openAll: 'View all',
    markAllRead: 'Mark all as read',
    empty: 'No notifications yet',
    emptyDesc: 'Your Vaultro alerts will appear here as soon as something happens.',
    unread: 'Unread',
    detailTitle: 'Notification',
    missing: 'Notification not found or no longer available.',
    toggleBalances: 'Show or hide balances',
  },

  importToken: {
    title: 'Import Tokens',
    searchPlaceholder: 'Search...',
    loading: 'Loading...',
    noTokens: 'No tokens',
    imported: 'Imported',
    import: 'Import',
    addCustom: 'Add Custom',
    customTitle: 'Custom Token',
    customDesc: 'Add a token that is not in the default list',
    close: 'Close',
  },

  tokenSelector: {
    title: 'Asset List',
    subtitle: 'Select an asset to continue',
    searchPlaceholder: 'Search...',
    importTokens: 'Import Tokens',
    addCustomToken: 'Custom Token',
    tokenContractAddress: 'Contract Address',
    addToken: 'Add Asset',
    adding: 'Adding...',
    noTokens: 'No tokens found',
    trySearching: 'Try searching...',
    searching: 'Searching Global List...',
    addCustomTokenDescription: 'Enter the contract address to import a custom token.',
    popularTokens: 'Popular Tokens',
    favorites: 'Favorites',
    globalBadge: 'Global',
    hideToken: 'Hide',
    selectAction: 'Select',
    tokenAddedSuccess: 'Token added to your asset list.',
    tokenNotFoundOnNetwork: 'Token not found on this network. Check the contract address and selected network.',
  },
  announcements: {
    actionLabel: 'Learn More',
  },
  welcome: {
    subtitle: 'True Self-Custody',
    createDesc: 'Create a new wallet with a secure recovery phrase',
    importDesc: 'Import an existing wallet using your recovery phrase',
    recoverDesc: 'Recover your account with your guardians',
    termsAgreement: 'By continuing, you agree to our Terms of Service',
  },
  createWallet: {
    confirmTitle: 'Confirm your recovery phrase',
  },
  importWallet: {
    tabMnemonic: 'Recovery Phrase',
    tabPrivateKey: 'Private Key',
    description: 'Import your existing wallet using a recovery phrase or private key',
    invalidMnemonicLength: 'Invalid mnemonic. Must be 12 or 24 words.',
    invalidPrivateKeyFormat: 'Invalid private key format',
    failedToImport: 'Failed to import wallet: ',
    mnemonicInputLabel: 'Recovery Phrase (12 or 24 words)',
    mnemonicInputPlaceholder: 'Enter your recovery phrase separated by spaces',
    privateKeyInputPlaceholder: 'Enter your private key (with or without 0x)',
    wordsEntered: '{count} words entered',
  },
  localReset: {
    title: 'Local Security Reset',
    subtitle: 'Vaultro Identity Shield',
    targetAccount: 'Target Account',
    authorizedSession: 'Authorized Device Session',
    verifyIdentity: 'Verify Identity',
    createNewPassword: 'Create New Password',
    updatePassword: 'Update Password',
    securedTitle: 'Vault Secured!',
    securedDesc: 'Password updated successfully. Your local vault is now safe.',
    backToUnlock: 'Back to Unlock',
    moreAccounts: '+ {count} other accounts',
    hardcoreTitle: 'Hardcore Mode Active',
    hardcoreDesc:
      'Biometric recovery is disabled in settings. You must wipe your wallet and restore using your Recovery Phrase.',
    wipeAndRestore: 'Wipe Wallet & Restore',
    retryBiometric: 'Retry Biometric Scan',
    lockedFor: 'Locked for {seconds}s',
    retryIn: 'Retry in {seconds}s',
    biometricUnavailable: 'Biometric Unavailable',
    biometricUnavailableDesc: 'Biometric authentication is not available on this device.',
  },
  store: {
    title: 'My Store',
    configTitle: 'Configure My Store',
    configDesc: 'Register your store details to receive identified payments.',
    storeName: 'Store Name',
    storeHandle: 'Store Handle',
    storeLogo: 'Logo URL',
    category: 'Category',
    save: 'Save Profile',
    sell: 'Sell',
    receive: 'Charge',
    amount: 'Sale Amount',
    success: 'Sale Completed!',
    waiting: 'Waiting for Payment...',
    paymentReceived: 'Payment of {amount} received successfully!',
    categoryGeneral: 'General',
    categoryFood: 'Food',
    categoryRetail: 'Retail',
    categoryServices: 'Services',
    serviceDisabled: 'Service Temporarily Unavailable',
    storeNameRequired: 'Store name is required.',
    profileUpdated: 'Store profile updated successfully.',
    copyPaymentLink: 'Copy Payment Link',
    paymentLinkCopied: 'Payment link copied.',
    txHashLabel: 'TX Hash',
    copyTxHash: 'Copy TX Hash',
    txHashCopied: 'TX hash copied.',
    viewOnExplorer: 'View on Explorer',
    copyTxLink: 'Copy TX Link',
    txLinkCopied: 'TX link copied.',
    reopenInvoice: 'Reopen Charge',
    viewReceipt: 'View Receipt',
    cancelPayment: 'Cancel Payment',
    salesTotal: 'Paid Total',
    salesPaid: 'Paid Invoices',
    salesPending: 'Pending Invoices',
    salesStatuses: 'Expired / Cancelled',
    invoiceHistoryTitle: 'Invoice History',
    invoiceHistoryCount: '{count} invoices found',
    dateFrom: 'From Date',
    dateTo: 'To Date',
    noInvoiceHistory: 'No invoices found',
    noInvoiceHistoryDesc: 'Adjust the filters or generate a new charge to start tracking sales.',
    openAmountInvoice: 'Open amount',
    expiresAt: 'Expires at',
    cancelInvoice: 'Cancel Invoice',
    invoiceCancelled: 'Invoice cancelled successfully.',
    invoiceCancelFailed: 'Could not cancel this invoice.',
    nfcUnavailableTitle: 'NFC Unavailable',
    nfcUnavailableDescription: 'This device cannot broadcast NFC payments right now.',
  },
  payments: {
    pay: 'Pay',
    payingTo: 'Paying to',
    confirmPay: 'Confirm Payment',
    success: 'Payment Completed!',
    merchantVerified: 'Verified Merchant',
    unknownMerchant: 'Unknown Merchant',
    nfcNotSupported: 'NFC not supported on this device',
    nfcScanning: 'Hold near to pay...',
    serviceDisabled: 'Digital payments temporarily unavailable',
    payToLabel: 'PAY TO:',
    orPayToLabel: 'OR PAY TO:',
    payValueLabel: 'VALUE:',
    nfcTitle: 'Ready to Pay',
    nfcDescription: 'Hold your device near the merchant terminal',
    nfcCancel: 'Cancel NFC',
    biometricScanning: 'Verifying Identity',
    biometricSuccess: 'Authorized',
    biometricFailed: 'Verification Failed',
    biometricInstruction: 'Touch ID / Face ID',
    biometricSubInstruction: 'Scan your finger or look at the device to authorize payment.',
    payWithStablecoin: 'Pay with Stablecoin',
    payNow: 'PAY',
    scanQr: 'Scan QR',
    tapNfc: 'Tap NFC',
    verifying: 'Verifying...',
    nfcActive: 'NFC ACTIVE',
    waitForPayerTap: 'WAIT FOR PAYER TAP',
    loadingTokens: 'Loading Tokens...',
    scanToPay: 'SCAN TO PAY',
    nfcSimulationTitle: 'NFC Simulation',
    nfcSimulationDesc: 'NFC hardware not detected. Using demo data.',
    nfcTagReadTitle: 'NFC Tag Read',
    nfcTagReadDesc: 'Merchant data loaded.',
    nfcReadErrorTitle: 'NFC Read Error',
    nfcReadErrorDesc: 'Could not read tag data. Try again.',
    nfcFailedTitle: 'NFC Failed',
    nfcFailedDesc: 'Could not start NFC scan.',
    cameraError: 'Camera Error',
    selectStablecoin: 'Select a stablecoin first',
    confirmPaymentOf: 'Confirm payment of {amount} {symbol}',
    targetPlaceholder: '@store, 0x... or link',
    noStoresYet: "Haven't found any stores yet?",
    inviteMerchants: 'Invite merchants to accept Vaultro.',
    invoicePaid: 'This invoice has already been paid.',
    invoiceExpired: 'This invoice has expired.',
    invoiceExpiredDesc: 'Create a new invoice to continue.',
  },
  stablecoins: {
    totalBalance: 'Total Stablecoin Balance',
  },
  jackpot: {
    title: 'Jackpot',
    subtitle: 'Accumulated Prize',
    play: 'Play Now',
    ticketPrice: 'Ticket Price',
    drawInterval: 'Next draw in',
    buyTicket: 'Buy Ticket',
    yourTickets: 'Your Tickets',
    jackpotFee: 'Jackpot Fee (10%)',
    nextDraw: 'Next draw in',
    winningNumbers: 'Winning Numbers',
    totalValue: 'Total Value',
    round: 'Round',
    selectNumbers: 'Select 6 to 10 numbers',
    luckyNumbers: 'Lucky Numbers',
    history: 'Draw History',
    howItWorks: 'How it Works',
    howItWorksDesc:
      '• Pick 6 to 10 numbers between 1 and 30 and join the daily Jackpot.\n\n• Each extra number increases the ticket price by its equivalent number of 6-number combinations.\n\n– 6 hits: 80% of the total prize pool\n\n– 5 hits: 15% of the total prize pool\n\n– 4 hits: 5% of the total prize pool\n\n• The jackpot rolls over automatically.\n• Prizes are credited and can be claimed in the app.\n• Draws happen every day at 21:00 UTC.',
    drawingSoon: 'Drawing Soon',
    congratulations: 'Congratulations!',
    winner: 'You Won!',
    noWinner: 'No Winner - Jackpot Accumulated',
    drawPending: 'Draw Processing',
    refundsAvailable: 'Expired ticket refund',
    claimRefund: 'Claim Refund',
    refundClaimed: 'Refund claimed',
    refundGasNotice: 'Claiming a refund requires a network transaction and network fee.',
    ticketsPurchased: 'Ticket Purchased!',
    insufficientFunds: 'Insufficient funds to play',
    numbersRange: 'Numbers must be between 1 and 30',
    exactMatch: 'Exact Match Required',
    agreeText: 'I agree to participate in Jackpot.',
    insufficientBalance: 'Insufficient balance. Please add funds.',
    serviceDisabled: 'Jackpot service is temporarily disabled',
    serviceFee: 'Service (Vaultro)',
    gaslessFee: 'Execution (Vaultro)',
    historyTitle: 'Jackpot History',
    myTickets: 'My Tickets',
    drawResults: 'Results',
    viewFullHistory: 'View Full History',
    playAgain: 'Play Again',
    lastDraw: 'Last Draw',
    noPastDraws: 'No draws have occurred on this network yet.',
    waitingDraw: 'Waiting for first draw',
    select6Numbers: 'Pick 6 to 10 numbers to see the fees',
    calculatingFees: 'Calculating fees...',
    poolContribution: 'Contribution (Prizes)',
    activeTicket: 'ACTIVE',
    totalWinners: 'Total Winning Quotas',
    hitsLabel: 'hits',
    noWinnersShort: 'No winners',
    paidValues: 'Paid Amount: {amount}',
    prizePool: 'Total Prize Pool',
    prizeValue: 'Prize Value: {amount}',
    winnersCount: '{count} Winning Quotas | Total Prize of {amount}',
    tier6Desc: '{count} winning quotas hit 6 numbers and each quota paid {amount}',
    tier5Desc: '{count} winning quotas hit 5 numbers and each quota paid {amount}',
    tier4Desc: '{count} winning quotas hit 4 numbers and each quota paid {amount}',
    accumulatedNotice: 'Total Accumulated: {amount}',
    accumulatedRealTime: 'Real-time Jackpot Funds',
    viewContract: 'View Explorer',
    activeTickets: 'active tickets',
    potentialWin: 'If you win today: {amount}',
    chance: 'Odds: 1 in 593,775',
  },
};
