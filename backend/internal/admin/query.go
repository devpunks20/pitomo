package admin

import (
	"net/http"
	"strconv"
	"strings"
)

type ListQuery struct {
	Page     int
	PageSize int
	Ordering []OrderClause
	Filters  []FilterClause
	Search   string
}

type OrderClause struct {
	Field string
	Desc  bool
}

type FilterClause struct {
	Field string
	Op    string
	Value string
}

const (
	defaultPageSize = 20
	maxPageSize     = 100
	maxExportRows   = 5000
)

func parseListQuery(r *http.Request, meta *ResourceMeta) ListQuery {
	q := ListQuery{Page: 1, PageSize: defaultPageSize}

	if p := r.URL.Query().Get("page"); p != "" {
		if n, err := strconv.Atoi(p); err == nil && n > 0 {
			q.Page = n
		}
	}
	if ps := r.URL.Query().Get("page_size"); ps != "" {
		if n, err := strconv.Atoi(ps); err == nil && n > 0 {
			if n > maxPageSize {
				n = maxPageSize
			}
			q.PageSize = n
		}
	}

	if ord := r.URL.Query().Get("ordering"); ord != "" {
		q.Ordering = parseOrdering(ord, meta)
	} else if len(meta.Ordering) > 0 {
		q.Ordering = parseOrdering(strings.Join(meta.Ordering, ","), meta)
	}

	q.Search = strings.TrimSpace(r.URL.Query().Get("q"))

	fieldOps := allowedFieldOps(meta)
	for key, values := range r.URL.Query() {
		if key == "page" || key == "page_size" || key == "ordering" || key == "q" || key == "format" {
			continue
		}
		field, op, ok := splitFilterKey(key)
		if !ok {
			continue
		}
		if !fieldOps[field][op] {
			continue
		}
		for _, v := range values {
			q.Filters = append(q.Filters, FilterClause{Field: field, Op: op, Value: v})
		}
	}

	return q
}

func splitFilterKey(key string) (field, op string, ok bool) {
	if idx := strings.Index(key, "__"); idx > 0 {
		return key[:idx], key[idx+2:], true
	}
	return key, "exact", true
}

func allowedFieldOps(meta *ResourceMeta) map[string]map[string]bool {
	out := make(map[string]map[string]bool)
	for _, f := range meta.Fields {
		if !f.Filterable {
			continue
		}
		ops := map[string]bool{"exact": true, "in": true, "isnull": true}
		switch f.Type {
		case "string", "text":
			ops["icontains"] = true
		case "number":
			ops["gte"] = true
			ops["lte"] = true
			ops["gt"] = true
			ops["lt"] = true
		case "datetime", "date":
			ops["gte"] = true
			ops["lte"] = true
			ops["gt"] = true
			ops["lt"] = true
		case "bool":
			// exact only
		}
		out[f.Name] = ops
	}
	return out
}

func parseOrdering(raw string, meta *ResourceMeta) []OrderClause {
	allowed := make(map[string]bool)
	for _, f := range meta.Fields {
		allowed[f.Name] = true
	}
	for _, o := range meta.Ordering {
		o = strings.TrimPrefix(o, "-")
		allowed[o] = true
	}

	var out []OrderClause
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		desc := strings.HasPrefix(part, "-")
		name := strings.TrimPrefix(part, "-")
		if !allowed[name] {
			continue
		}
		out = append(out, OrderClause{Field: name, Desc: desc})
	}
	return out
}

func fieldByName(meta *ResourceMeta, name string) *FieldSpec {
	for i := range meta.Fields {
		if meta.Fields[i].Name == name {
			return &meta.Fields[i]
		}
	}
	return nil
}

func searchableFields(meta *ResourceMeta) []FieldSpec {
	var out []FieldSpec
	for _, f := range meta.Fields {
		if f.Searchable {
			out = append(out, f)
		}
	}
	return out
}
