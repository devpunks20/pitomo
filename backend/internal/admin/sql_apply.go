package admin

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/google/uuid"
)

type sqlBuilder struct {
	args   []any
	where  []string
	order  []string
	limit  int
	offset int
}

func newSQLBuilder() *sqlBuilder {
	return &sqlBuilder{}
}

func (b *sqlBuilder) addArg(v any) string {
	b.args = append(b.args, v)
	return fmt.Sprintf("$%d", len(b.args))
}

func applyFilters(b *sqlBuilder, meta *ResourceMeta, q ListQuery) {
	for _, f := range q.Filters {
		field := fieldByName(meta, f.Field)
		if field == nil || !field.Filterable {
			continue
		}
		col := field.Column
		switch f.Op {
		case "exact":
			ph := b.addArg(f.Value)
			b.where = append(b.where, fmt.Sprintf("%s = %s", col, ph))
		case "icontains":
			ph := b.addArg("%" + f.Value + "%")
			b.where = append(b.where, fmt.Sprintf("%s ILIKE %s", col, ph))
		case "gte":
			ph := b.addArg(f.Value)
			b.where = append(b.where, fmt.Sprintf("%s >= %s", col, ph))
		case "lte":
			ph := b.addArg(f.Value)
			b.where = append(b.where, fmt.Sprintf("%s <= %s", col, ph))
		case "gt":
			ph := b.addArg(f.Value)
			b.where = append(b.where, fmt.Sprintf("%s > %s", col, ph))
		case "lt":
			ph := b.addArg(f.Value)
			b.where = append(b.where, fmt.Sprintf("%s < %s", col, ph))
		case "in":
			parts := strings.Split(f.Value, ",")
			if len(parts) == 0 {
				continue
			}
			placeholders := make([]string, 0, len(parts))
			for _, p := range parts {
				p = strings.TrimSpace(p)
				if p == "" {
					continue
				}
				placeholders = append(placeholders, b.addArg(p))
			}
			if len(placeholders) > 0 {
				b.where = append(b.where, fmt.Sprintf("%s IN (%s)", col, strings.Join(placeholders, ", ")))
			}
		case "isnull":
			isNull := f.Value == "true" || f.Value == "1"
			if isNull {
				b.where = append(b.where, fmt.Sprintf("%s IS NULL", col))
			} else {
				b.where = append(b.where, fmt.Sprintf("%s IS NOT NULL", col))
			}
		}
	}

	if q.Search != "" {
		searchFields := searchableFields(meta)
		if len(searchFields) > 0 {
			orParts := make([]string, 0, len(searchFields))
			for _, sf := range searchFields {
				ph := b.addArg("%" + q.Search + "%")
				orParts = append(orParts, fmt.Sprintf("%s::text ILIKE %s", sf.Column, ph))
			}
			b.where = append(b.where, "("+strings.Join(orParts, " OR ")+")")
		}
	}
}

func applyOrdering(b *sqlBuilder, meta *ResourceMeta, ordering []OrderClause) {
	for _, o := range ordering {
		field := fieldByName(meta, o.Field)
		if field == nil {
			continue
		}
		dir := "ASC"
		if o.Desc {
			dir = "DESC"
		}
		b.order = append(b.order, fmt.Sprintf("%s %s", field.Column, dir))
	}
}

func selectColumns(meta *ResourceMeta) string {
	cols := make([]string, 0, len(meta.Fields))
	seen := make(map[string]bool)
	for _, f := range meta.Fields {
		if seen[f.Column] {
			continue
		}
		seen[f.Column] = true
		cols = append(cols, f.Column)
	}
	return strings.Join(cols, ", ")
}

func parsePKValue(def *ResourceDef, raw string) (any, error) {
	switch def.PKType {
	case "int64":
		return strconv.ParseInt(raw, 10, 64)
	case "uuid":
		if _, err := uuid.Parse(raw); err != nil {
			return nil, newValidationError("invalid UUID")
		}
		return raw, nil
	case "string":
		return raw, nil
	default:
		return raw, nil
	}
}
