# =============================================================================
# OncoAI Live — living meta-analysis analysis script (GitHub Pages ready)
#
# Reads the data-extraction sheet (data/extraction.csv, built from
# data/extraction_template.csv) and produces everything the website loads:
#
#   figures/Forest_<EP>_by_domain[ _replace].png/.pdf   pooled, grouped by domain
#   figures/<EP>_<domain_slug>[ _replace].png/.pdf      one clinical domain
#   figures/Subgroup_<EP>_<Factor>[ _replace].png/.pdf  subgroup / meta-regression
#   results/summary.json          pooled estimates shown on the Overview tab
#   results/available.json        which domain/endpoint/factor plots exist
#   results/pooled_by_domain.csv  per-domain pooled table
#   results/included_trials.json  citation list shown on the Citations tab
#
# Model: random-effects, REML (metafor::rma), on the log scale of a ratio
# measure (RR or HR).
#
# Run from the repository root:   Rscript scripts/run_oncoai.R
# Test locally with a web server (NOT file://), e.g.:  python3 -m http.server
# =============================================================================

pkgs <- c("metafor", "jsonlite")
missing <- pkgs[!pkgs %in% rownames(installed.packages())]
if (length(missing) > 0) install.packages(missing, repos = "https://cloud.r-project.org")
suppressPackageStartupMessages({
  library(metafor)
  library(jsonlite)
})

# =============================================================================
# 0) SETTINGS
# =============================================================================
args <- commandArgs(trailingOnly = TRUE)
repo_dir   <- if (length(args) >= 1) args[1] else "."
input_file <- if (length(args) >= 2) args[2] else file.path(repo_dir, "data", "extraction.csv")

fig_dir <- file.path(repo_dir, "figures")
res_dir <- file.path(repo_dir, "results")
dir.create(fig_dir, showWarnings = FALSE, recursive = TRUE)
dir.create(res_dir, showWarnings = FALSE, recursive = TRUE)

# Minimum number of trials before a pooled estimate is computed
MIN_K_POOL <- 2

# =============================================================================
# 1) FIXED VOCABULARIES — must match index.html (CONFIG block)
# =============================================================================
comparisons <- c(
  assist  = "AI-assisted care vs standard care",
  replace = "AI replacing a human step vs standard workflow"
)
comparison_suffix <- c(assist = "", replace = "_replace")

endpoints <- list(
  DET    = list(label = "Detection rate (cancer or precancerous lesion)", measure = "RR",
                favours_low = FALSE),
  RECALL = list(label = "Recall / false-positive rate", measure = "RR",
                favours_low = TRUE),
  OS     = list(label = "Overall survival", measure = "HR",
                favours_low = TRUE),
  ACU    = list(label = "Acute care use (ED visits / unplanned admissions)", measure = "RR",
                favours_low = TRUE)
)

domain_order <- c(
  "precancerous colorectal lesions (colonoscopy)",
  "screening and early detection",
  "diagnosis and staging",
  "radiotherapy",
  "systemic therapy and decision support",
  "supportive care and follow-up",
  "ai scribes and ambient documentation"
)
domain_pretty <- c(
  "precancerous colorectal lesions (colonoscopy)" = "Precancerous colorectal lesions (colonoscopy)",
  "screening and early detection"         = "Screening & early detection",
  "diagnosis and staging"                 = "Diagnosis & staging",
  "radiotherapy"                          = "Radiotherapy",
  "systemic therapy and decision support" = "Systemic therapy & decision support",
  "supportive care and follow-up"         = "Supportive care & follow-up",
  "ai scribes and ambient documentation"  = "AI scribes & ambient AI"
)

# Subgroup factors (column names in the extraction sheet)
subgroup_factors <- c(
  "AI_type", "AI_role", "Regulatory_cleared", "Tumortype", "Publication_period", "Randomization_unit",
  "Blinding", "RoB2_overall", "Centers", "Region", "Sample_over_1000",
  "Publication_type", "Industry_funded", "CONSORT_AI"
)

# =============================================================================
# 2) HELPERS
# =============================================================================
domain_slug <- function(x) {
  x <- tolower(trimws(x))
  x <- gsub("[^a-z0-9]+", "_", x)
  gsub("^_+|_+$", "", x)
}

num <- function(x) {
  x <- gsub("\\s+", "", as.character(x))
  x <- gsub(",", ".", x, fixed = TRUE)
  suppressWarnings(as.numeric(x))
}

format_p <- function(p) {
  if (is.na(p)) return(NA_character_)
  if (p < 0.001) return("<0.001")
  formatC(p, digits = 3, format = "f")
}

col_or_na <- function(d, col) if (col %in% names(d)) d[[col]] else rep(NA, nrow(d))

# Effect size per trial for one endpoint.
# Priority 1: reported ratio + 95% CI (<EP>_est, <EP>_lo, <EP>_hi) — required for
#             HRs and for cluster-randomized trials (use the cluster-adjusted value).
# Priority 2: raw counts (<EP>_events_AI, <EP>_n_AI, <EP>_events_ctrl, <EP>_n_ctrl)
#             -> log risk ratio via metafor::escalc (RR endpoints only).
endpoint_data <- function(d, ep) {
  est <- num(col_or_na(d, paste0(ep, "_est")))
  lo  <- num(col_or_na(d, paste0(ep, "_lo")))
  hi  <- num(col_or_na(d, paste0(ep, "_hi")))
  yi  <- ifelse(is.finite(est) & is.finite(lo) & is.finite(hi) & est > 0 & lo > 0 & hi > lo,
                log(est), NA_real_)
  sei <- ifelse(is.finite(yi), (log(hi) - log(lo)) / (2 * qnorm(0.975)), NA_real_)

  if (endpoints[[ep]]$measure == "RR") {
    ai_e <- num(col_or_na(d, paste0(ep, "_events_AI")))
    ai_n <- num(col_or_na(d, paste0(ep, "_n_AI")))
    c_e  <- num(col_or_na(d, paste0(ep, "_events_ctrl")))
    c_n  <- num(col_or_na(d, paste0(ep, "_n_ctrl")))
    use_counts <- !is.finite(yi) & is.finite(ai_e) & is.finite(ai_n) &
      is.finite(c_e) & is.finite(c_n) & ai_n > 0 & c_n > 0
    if (any(use_counts)) {
      es <- escalc(measure = "RR", ai = ai_e[use_counts], n1i = ai_n[use_counts],
                   ci = c_e[use_counts], n2i = c_n[use_counts])
      yi[use_counts]  <- as.numeric(es$yi)
      sei[use_counts] <- sqrt(as.numeric(es$vi))
    }
  }
  keep <- is.finite(yi) & is.finite(sei) & sei > 0
  if (!any(keep)) return(NULL)
  out <- d[keep, , drop = FALSE]
  out$yi  <- yi[keep]
  out$sei <- sei[keep]
  out
}

fit_re <- function(d) {
  if (is.null(d) || nrow(d) < MIN_K_POOL) return(NULL)
  tryCatch(rma(yi = yi, sei = sei, data = d, method = "REML"),
           error = function(e) { message("  rma failed: ", conditionMessage(e)); NULL })
}

pooled_list <- function(fit, d) {
  if (is.null(fit)) return(NULL)
  list(
    k        = fit$k,
    patients = if (all(is.na(d$N_total))) NULL else sum(d$N_total, na.rm = TRUE),
    est      = round(exp(as.numeric(fit$b)), 2),
    lo       = round(exp(fit$ci.lb), 2),
    hi       = round(exp(fit$ci.ub), 2),
    p        = format_p(fit$pval),
    i2       = round(fit$I2, 1),
    tau2     = signif(fit$tau2, 3)
  )
}

study_labels <- function(d) {
  a <- ifelse(is.na(d$First_Author) | d$First_Author == "", "Study", d$First_Author)
  y <- ifelse(is.na(d$Year), "", paste0(" ", d$Year))
  ac <- ifelse(is.na(d$Acronym) | d$Acronym == "", "", paste0(" (", d$Acronym, ")"))
  paste0(a, y, ac)
}

# Grouped forest plot: studies sorted by group, a pooled diamond per group
# (when k >= MIN_K_POOL) and an overall diamond at the bottom.
grouped_forest <- function(d, group_col, group_levels, group_pretty, ep, title, file_stub,
                           test_label = NULL) {
  info <- endpoints[[ep]]
  d$grp <- factor(as.character(d[[group_col]]), levels = group_levels)
  d <- d[!is.na(d$grp), , drop = FALSE]
  if (nrow(d) == 0) return(FALSE)
  d <- d[order(d$grp, d$yi), , drop = FALSE]
  present <- group_levels[group_levels %in% as.character(d$grp)]

  # Row layout (top -> bottom)
  rows <- numeric(nrow(d)); pooled_y <- c(); header_y <- c()
  y <- nrow(d) + 4 * length(present) + 2
  for (g in present) {
    header_y[g] <- y; y <- y - 1
    idx <- which(as.character(d$grp) == g)
    rows[idx] <- seq(y, by = -1, length.out = length(idx))
    y <- y - length(idx)
    pooled_y[g] <- y; y <- y - 2
  }
  # shift everything so the last group's pooled row sits at y = 1 (overall at -1)
  shift <- min(pooled_y) - 1
  rows <- rows - shift; pooled_y <- pooled_y - shift; header_y <- header_y - shift
  ylim_top <- max(header_y) + 3

  overall <- fit_re(d)
  height <- max(5, min(30, 0.28 * (ylim_top + 4)))

  draw <- function() {
    xs <- exp(d$yi + c(-1, 1) %o% (1.96 * d$sei))
    lo_x <- max(0.05, min(xs, na.rm = TRUE) * 0.8)
    hi_x <- min(20, max(xs, na.rm = TRUE) * 1.25)
    at <- pretty(log(c(lo_x, hi_x)), n = 5)
    at <- at[exp(at) >= lo_x * 0.8 & exp(at) <= hi_x * 1.2]
    forest(d$yi, sei = d$sei, slab = study_labels(d), rows = rows, atransf = exp,
           refline = 0, at = at,
           ylim = c(-2, ylim_top), xlab = paste0(info$measure, " (log scale)"),
           header = c("Study", paste0(info$measure, " [95% CI]")),
           cex = 0.8, top = 2)
    op <- par(font = 2)
    for (g in present) {
      k_g <- sum(as.character(d$grp) == g)
      text(par("usr")[1], header_y[g], pos = 4, cex = 0.8,
           paste0(group_pretty[[g]], " (k=", k_g, ")"))
    }
    par(op)
    for (g in present) {
      fg <- fit_re(d[as.character(d$grp) == g, , drop = FALSE])
      if (!is.null(fg)) {
        addpoly(fg, row = pooled_y[g], atransf = exp, cex = 0.75,
                mlab = paste0("RE model (I2 = ", round(fg$I2), "%)"))
      }
    }
    if (!is.null(overall)) {
      addpoly(overall, row = -1, atransf = exp, cex = 0.8,
              mlab = paste0("Overall RE model: p ", ifelse(overall$pval < 0.001, "< 0.001",
                            paste0("= ", format_p(overall$pval))),
                            ", I2 = ", round(overall$I2), "%"))
    }
    if (!is.null(test_label)) mtext(test_label, side = 1, line = 4, cex = 0.75)
    mtext(title, side = 3, line = 1, font = 2, cex = 0.95)
  }

  pdf(file.path(fig_dir, paste0(file_stub, ".pdf")), width = 10, height = height)
  draw(); dev.off()
  png(file.path(fig_dir, paste0(file_stub, ".png")), width = 10, height = height,
      units = "in", res = 200)
  draw(); dev.off()
  TRUE
}

# =============================================================================
# 3) LOAD DATA
# =============================================================================
if (!file.exists(input_file)) stop("Extraction file not found: ", input_file)
dat <- read.csv(input_file, stringsAsFactors = FALSE, check.names = FALSE,
                na.strings = c("", "NA", "NR"), encoding = "UTF-8")

required <- c("Study_ID", "First_Author", "Year", "Comparison", "Domain", "N_total")
miss <- setdiff(required, names(dat))
if (length(miss) > 0) stop("Missing required column(s): ", paste(miss, collapse = ", "))

dat$Comparison <- tolower(trimws(dat$Comparison))
bad_cmp <- setdiff(unique(na.omit(dat$Comparison)), names(comparisons))
if (length(bad_cmp) > 0) stop("Unknown Comparison value(s): ", paste(bad_cmp, collapse = ", "),
                              " — allowed: ", paste(names(comparisons), collapse = ", "))
dat$Domain <- tolower(trimws(dat$Domain))
bad_dom <- setdiff(unique(na.omit(dat$Domain)), domain_order)
if (length(bad_dom) > 0) stop("Unknown Domain value(s): ", paste(bad_dom, collapse = ", "),
                              " — allowed: ", paste(domain_order, collapse = " | "))
if (any(duplicated(dat$Study_ID))) stop("Duplicated Study_ID values: ",
                                         paste(unique(dat$Study_ID[duplicated(dat$Study_ID)]), collapse = ", "))
dat$N_total <- num(dat$N_total)
if (!"Acronym" %in% names(dat)) dat$Acronym <- NA

# Remove stale figures so the website never shows a plot from an older run
old <- list.files(fig_dir, pattern = "\\.(png|pdf)$", full.names = TRUE)
if (length(old) > 0) invisible(file.remove(old))

# =============================================================================
# 4) ANALYSES
# =============================================================================
ci_list <- function(fit) if (is.null(fit)) NULL else list(
  est = exp(as.numeric(fit$b)), lo = exp(fit$ci.lb), hi = exp(fit$ci.ub),
  pi_lo = tryCatch(exp(predict(fit)$pi.lb), error = function(e) NULL),
  pi_hi = tryCatch(exp(predict(fit)$pi.ub), error = function(e) NULL),
  k = fit$k, p = fit$pval, i2 = fit$I2, tau2 = fit$tau2)
forest_out <- list()

summary_out <- list(generated = format(Sys.time(), "%Y-%m-%d", tz = "UTC"),
                    model = "Random-effects (REML), metafor",
                    comparisons = list())
available <- list()
domain_rows <- list()

for (cmp in names(comparisons)) {
  dc <- dat[!is.na(dat$Comparison) & dat$Comparison == cmp, , drop = FALSE]
  sfx <- comparison_suffix[[cmp]]
  cmp_out <- list(label = comparisons[[cmp]],
                  trials = nrow(dc),
                  patients = if (nrow(dc) == 0 || all(is.na(dc$N_total))) NULL else sum(dc$N_total, na.rm = TRUE),
                  endpoints = list())
  available[[cmp]] <- list(domains = list(), subgroups = list())

  for (ep in names(endpoints)) {
    de <- endpoint_data(dc, ep)
    if (is.null(de)) next
    message(sprintf("[%s] %s: %d trial(s)", cmp, ep, nrow(de)))
    fit <- fit_re(de)

    w <- if (is.null(fit)) rep(NA_real_, nrow(de)) else weights(fit)
    fdat <- list(measure = endpoints[[ep]]$measure, label = endpoints[[ep]]$label,
               favours_low = endpoints[[ep]]$favours_low, pooled = ci_list(fit), by_domain = list(), subgroups = list(),
               studies = lapply(seq_len(nrow(de)), function(i) list(
                 id = de$Study_ID[i], label = study_labels(de[i, , drop = FALSE]), domain = de$Domain[i],
                 n = if (is.na(de$N_total[i])) NULL else de$N_total[i],
                 est = exp(de$yi[i]), lo = exp(de$yi[i] - qnorm(0.975) * de$sei[i]), hi = exp(de$yi[i] + qnorm(0.975) * de$sei[i]),
                 weight = if (is.na(w[i])) NULL else w[i])))
    for (dm in domain_order) {
      dd <- de[de$Domain == dm, , drop = FALSE]
      if (nrow(dd) > 0) fdat$by_domain[[dm]] <- c(list(k = nrow(dd)), ci_list(fit_re(dd)))
    }
    # Site views: "cancer" = every cancer category except precancerous colonoscopy (and AI scribes)
    dv <- de[!(de$Domain %in% c("precancerous colorectal lesions (colonoscopy)", "ai scribes and ambient documentation")), , drop = FALSE]
    fv <- fit_re(dv)
    fdat$by_view <- list(cancer = if (is.null(fv)) list(k = nrow(dv)) else ci_list(fv))
    ep_out <- list(label = endpoints[[ep]]$label, measure = endpoints[[ep]]$measure,
                   k = nrow(de), pooled = pooled_list(fit, de), by_domain = list())

    # (A) all domains
    if (grouped_forest(de, "Domain", domain_order, domain_pretty, ep,
                       paste0(endpoints[[ep]]$label, " - ", comparisons[[cmp]]),
                       paste0("Forest_", ep, "_by_domain", sfx))) {
      available[[cmp]]$domains[["all"]] <- c(available[[cmp]]$domains[["all"]], ep)
    }

    # (B) one domain at a time
    for (dm in domain_order) {
      dd <- de[de$Domain == dm, , drop = FALSE]
      if (nrow(dd) == 0) next
      grouped_forest(dd, "Domain", domain_order, domain_pretty, ep,
                     paste0(endpoints[[ep]]$label, " - ", domain_pretty[[dm]]),
                     paste0(ep, "_", domain_slug(dm), sfx))
      available[[cmp]]$domains[[dm]] <- c(available[[cmp]]$domains[[dm]], ep)
      fd <- fit_re(dd)
      pl <- pooled_list(fd, dd)
      ep_out$by_domain[[dm]] <- if (is.null(pl)) list(k = nrow(dd)) else pl
      domain_rows[[length(domain_rows) + 1]] <- data.frame(
        Comparison = cmp, Endpoint = ep, Domain = domain_pretty[[dm]], k = nrow(dd),
        Pooled = if (is.null(pl)) NA else sprintf("%.2f [%.2f, %.2f]", pl$est, pl$lo, pl$hi),
        p = if (is.null(pl)) NA else pl$p,
        I2 = if (is.null(pl)) NA else pl$i2,
        stringsAsFactors = FALSE)
    }

    # (C) subgroup analyses (meta-regression test for subgroup differences)
    for (fc in intersect(subgroup_factors, names(de))) {
      ds <- de[!is.na(de[[fc]]) & trimws(as.character(de[[fc]])) != "", , drop = FALSE]
      levs <- sort(unique(as.character(ds[[fc]])))
      if (length(levs) < 2 || nrow(ds) < 3) next
      mr <- tryCatch(rma(yi = yi, sei = sei, mods = ~ factor(ds[[fc]]), data = ds, method = "REML"),
                     error = function(e) NULL)
      test_lab <- if (is.null(mr)) NULL else
        sprintf("Test for subgroup differences (meta-regression): QM(df = %d) = %.2f, p %s",
                mr$QMdf[1], mr$QM, ifelse(mr$QMp < 0.001, "< 0.001", paste0("= ", format_p(mr$QMp))))
      fdat$subgroups[[fc]] <- list(
        p_interaction = if (is.null(mr)) NULL else mr$QMp,
        levels = lapply(levs, function(l) { dl <- ds[as.character(ds[[fc]]) == l, , drop = FALSE]
          c(list(level = l, k = nrow(dl)), ci_list(fit_re(dl))) }))
      ok <- grouped_forest(ds, fc, levs, setNames(as.list(levs), levs), ep,
                           paste0(endpoints[[ep]]$label, " - by ", fc),
                           paste0("Subgroup_", ep, "_", fc, sfx), test_label = test_lab)
      if (ok) available[[cmp]]$subgroups[[fc]] <- c(available[[cmp]]$subgroups[[fc]], ep)
    }
    cmp_out$endpoints[[ep]] <- ep_out
    forest_out[[cmp]][[ep]] <- fdat
  }
  summary_out$comparisons[[cmp]] <- cmp_out
}

# =============================================================================
# 5) WRITE RESULTS FOR THE WEBSITE
# =============================================================================
write_json(forest_out, file.path(res_dir, "forest_data.json"), auto_unbox = TRUE, pretty = TRUE, null = "null", digits = 6)
write_json(summary_out, file.path(res_dir, "summary.json"), auto_unbox = TRUE, pretty = TRUE, null = "null")
write_json(available,   file.path(res_dir, "available.json"), auto_unbox = FALSE, pretty = TRUE)
if (length(domain_rows) > 0) {
  write.csv(do.call(rbind, domain_rows), file.path(res_dir, "pooled_by_domain.csv"), row.names = FALSE)
}

cit_col <- if ("Citation" %in% names(dat)) dat$Citation else rep(NA, nrow(dat))
trials <- lapply(seq_len(nrow(dat)), function(i) list(
  id = dat$Study_ID[i], comparison = dat$Comparison[i], domain = dat$Domain[i],
  label = study_labels(dat[i, , drop = FALSE]),
  citation = if (is.na(cit_col[i])) NULL else cit_col[i]
))
write_json(trials, file.path(res_dir, "included_trials.json"), auto_unbox = TRUE, pretty = TRUE, null = "null")

message("Done. Figures in ", normalizePath(fig_dir), " ; results in ", normalizePath(res_dir))
